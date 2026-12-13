<?php

namespace App\Services\AiAgent;

use App\Models\AiAgentMessage;
use App\Models\AiKillSwitch;
use App\Models\School;
use App\Models\SchoolAiAgent;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class AiKillSwitchService
{
    private const GLOBAL_CACHE_KEY = 'ai_kill_switch:global';
    private const CACHE_TTL_SECONDS = 15;

    /**
     * Check global kill switch (env flag + DB record).
     *
     * @return array{killed: bool, env_forced: bool, reason: ?string, expires_at: ?string, auto_triggered: bool}
     */
    public function isGlobalKilled(): array
    {
        $envForced = (bool) config('services.gemini.kill_switch', false);
        if ($envForced) {
            return [
                'killed' => true,
                'env_forced' => true,
                'reason' => 'Global Gemini API kill switch enabled via environment configuration.',
                'expires_at' => null,
                'auto_triggered' => false,
            ];
        }

        $cached = Cache::remember(self::GLOBAL_CACHE_KEY, self::CACHE_TTL_SECONDS, function (): array {
            $record = AiKillSwitch::query()
                ->where('scope', 'global')
                ->active()
                ->latest('updated_at')
                ->first();

            if ($record === null) {
                return [
                    'killed' => false,
                    'env_forced' => false,
                    'reason' => null,
                    'expires_at' => null,
                    'auto_triggered' => false,
                ];
            }

            return [
                'killed' => true,
                'env_forced' => false,
                'reason' => $record->reason,
                'expires_at' => $record->expires_at?->toIso8601String(),
                'auto_triggered' => (bool) $record->auto_triggered,
            ];
        });

        return $cached;
    }

    /**
     * Check per-school kill switch + daily token circuit breaker.
     *
     * @return array{killed: bool, reason: ?string, auto_triggered: bool, expires_at: ?string, tokens_used_today: int, daily_token_budget: int}
     */
    public function isSchoolKilled(School $school, ?SchoolAiAgent $agent = null): array
    {
        $agent ??= SchoolAiAgent::forSchool($school);
        $today = now()->toDateString();

        $tokensToday = $agent->tokens_today_date === $today ? (int) ($agent->tokens_used_today ?? 0) : 0;
        $dailyBudget = max(0, (int) ($agent->daily_token_budget ?? 50000));

        if ((bool) $agent->kill_switched) {
            return [
                'killed' => true,
                'reason' => $agent->kill_switch_reason ?: "AI assistant for {$school->name} has been paused by an administrator.",
                'auto_triggered' => false,
                'expires_at' => null,
                'tokens_used_today' => $tokensToday,
                'daily_token_budget' => $dailyBudget,
            ];
        }

        $switch = Cache::remember($this->schoolCacheKey($school->id), self::CACHE_TTL_SECONDS, function () use ($school): ?array {
            $record = AiKillSwitch::query()
                ->where('scope', 'school')
                ->where('school_id', $school->id)
                ->active()
                ->latest('updated_at')
                ->first();

            if ($record === null) {
                return null;
            }

            return [
                'reason' => $record->reason,
                'auto_triggered' => (bool) $record->auto_triggered,
                'expires_at' => $record->expires_at?->toIso8601String(),
            ];
        });

        if ($switch !== null) {
            return [
                'killed' => true,
                'reason' => $switch['reason'] ?: "AI assistant for {$school->name} is temporarily suspended.",
                'auto_triggered' => $switch['auto_triggered'],
                'expires_at' => $switch['expires_at'],
                'tokens_used_today' => $tokensToday,
                'daily_token_budget' => $dailyBudget,
            ];
        }

        if ($dailyBudget > 0 && $tokensToday >= $dailyBudget) {
            return [
                'killed' => true,
                'reason' => "Daily AI token cap ({$dailyBudget} tokens) reached for {$school->name}.",
                'auto_triggered' => true,
                'expires_at' => now()->endOfDay()->toIso8601String(),
                'tokens_used_today' => $tokensToday,
                'daily_token_budget' => $dailyBudget,
            ];
        }

        return [
            'killed' => false,
            'reason' => null,
            'auto_triggered' => false,
            'expires_at' => null,
            'tokens_used_today' => $tokensToday,
            'daily_token_budget' => $dailyBudget,
        ];
    }

    /**
     * Check per-user / visitor kill switches and daily per-user request & token caps.
     *
     * @return array{killed: bool, reason: ?string, auto_triggered: bool, expires_at: ?string}
     */
    public function isUserKilled(
        School $school,
        SchoolAiAgent $agent,
        ?string $userId = null,
        ?string $visitorKey = null
    ): array {
        $targets = array_values(array_filter(array_unique([$userId, $visitorKey])));
        if (empty($targets)) {
            return [
                'killed' => false,
                'reason' => null,
                'auto_triggered' => false,
                'expires_at' => null,
            ];
        }

        $record = AiKillSwitch::query()
            ->where('scope', 'user')
            ->whereIn('target_id', $targets)
            ->where(function ($q) use ($school): void {
                $q->whereNull('school_id')
                    ->orWhere('school_id', $school->id);
            })
            ->active()
            ->latest('updated_at')
            ->first();

        if ($record !== null) {
            return [
                'killed' => true,
                'reason' => $record->reason ?: 'AI assistant access for this user has been suspended.',
                'auto_triggered' => (bool) $record->auto_triggered,
                'expires_at' => $record->expires_at?->toIso8601String(),
            ];
        }

        $startOfDay = now()->startOfDay();
        $usage = AiAgentMessage::query()
            ->where('school_id', $school->id)
            ->where('role', 'assistant')
            ->where('created_at', '>=', $startOfDay)
            ->where(function ($q): void {
                $q->whereNull('route_decision')
                    ->orWhere('route_decision', 'not like', 'blocked_%');
            })
            ->where(function ($q) use ($userId, $visitorKey): void {
                if ($userId !== null && $userId !== '') {
                    $q->orWhere('user_id', $userId);
                }
                if ($visitorKey !== null && $visitorKey !== '') {
                    $q->orWhere('visitor_key', $visitorKey);
                }
            })
            ->selectRaw('COUNT(*) as req_count, COALESCE(SUM(total_tokens), 0) as tokens_sum')
            ->first();

        $reqCount = (int) ($usage?->req_count ?? 0);
        $tokensSum = (int) ($usage?->tokens_sum ?? 0);
        $maxReq = (int) ($agent->per_user_daily_request_limit ?? 30);
        $maxTok = (int) ($agent->per_user_daily_token_limit ?? 5000);

        if ($maxReq > 0 && $reqCount >= $maxReq) {
            return [
                'killed' => true,
                'reason' => "Daily per-user AI request limit ({$maxReq}) reached.",
                'auto_triggered' => true,
                'expires_at' => now()->endOfDay()->toIso8601String(),
            ];
        }

        if ($maxTok > 0 && $tokensSum >= $maxTok) {
            return [
                'killed' => true,
                'reason' => "Daily per-user AI token limit ({$maxTok}) reached.",
                'auto_triggered' => true,
                'expires_at' => now()->endOfDay()->toIso8601String(),
            ];
        }

        return [
            'killed' => false,
            'reason' => null,
            'auto_triggered' => false,
            'expires_at' => null,
        ];
    }

    /**
     * Evaluate all 3 tiers (Global -> School -> User) in strict priority order.
     *
     * @return array{decision: string, reply: string, reason: ?string}|null
     */
    public function checkAll(
        School $school,
        ?SchoolAiAgent $agent = null,
        ?string $userId = null,
        ?string $visitorKey = null
    ): ?array {
        $global = $this->isGlobalKilled();
        if ($global['killed']) {
            return [
                'decision' => 'blocked_global_kill_switch',
                'reply' => 'AI assistant services are temporarily paused platform-wide for maintenance and cost protection.',
                'reason' => $global['reason'],
            ];
        }

        $agent ??= SchoolAiAgent::forSchool($school);

        $schoolStatus = $this->isSchoolKilled($school, $agent);
        if ($schoolStatus['killed']) {
            return [
                'decision' => 'blocked_school_kill_switch',
                'reply' => "The AI assistant for {$school->name} is temporarily paused. Please contact the school administration directly.",
                'reason' => $schoolStatus['reason'],
            ];
        }

        $userStatus = $this->isUserKilled($school, $agent, $userId, $visitorKey);
        if ($userStatus['killed']) {
            return [
                'decision' => 'blocked_user_kill_switch',
                'reply' => 'Your AI assistant usage has reached its limit or been temporarily restricted. Please try again later or contact the school.',
                'reason' => $userStatus['reason'],
            ];
        }

        return null;
    }

    public function setGlobalKillSwitch(
        bool $killed,
        ?string $reason,
        ?string $actorId,
        ?Carbon $expiresAt = null,
        bool $autoTriggered = false
    ): array {
        AiKillSwitch::query()->where('scope', 'global')->delete();

        if ($killed) {
            AiKillSwitch::create([
                'scope' => 'global',
                'is_killed' => true,
                'reason' => $reason ?: 'Platform-wide AI kill switch activated.',
                'auto_triggered' => $autoTriggered,
                'triggered_by' => $actorId,
                'expires_at' => $expiresAt,
            ]);
        }

        Cache::forget(self::GLOBAL_CACHE_KEY);

        return $this->isGlobalKilled();
    }

    public function setSchoolKillSwitch(
        School $school,
        bool $killed,
        ?string $reason,
        ?string $actorId,
        ?Carbon $expiresAt = null,
        bool $autoTriggered = false
    ): array {
        $agent = SchoolAiAgent::forSchool($school);

        DB::transaction(function () use ($school, $agent, $killed, $reason, $actorId, $expiresAt, $autoTriggered): void {
            AiKillSwitch::query()
                ->where('scope', 'school')
                ->where('school_id', $school->id)
                ->delete();

            if ($killed) {
                AiKillSwitch::create([
                    'scope' => 'school',
                    'school_id' => $school->id,
                    'target_id' => $school->id,
                    'is_killed' => true,
                    'reason' => $reason ?: "Emergency AI stop activated for {$school->name}.",
                    'auto_triggered' => $autoTriggered,
                    'triggered_by' => $actorId,
                    'expires_at' => $expiresAt,
                ]);
            }

            $agent->update([
                'kill_switched' => $killed && $expiresAt === null,
                'kill_switch_reason' => $killed ? ($reason ?: "Emergency AI stop activated for {$school->name}.") : null,
                'kill_switched_at' => $killed ? now() : null,
            ]);
        });

        Cache::forget($this->schoolCacheKey($school->id));

        return $this->isSchoolKilled($school, $agent->fresh());
    }

    public function setUserKillSwitch(
        string $targetId,
        bool $killed,
        ?string $schoolId,
        ?string $reason,
        ?string $actorId,
        ?Carbon $expiresAt = null,
        bool $autoTriggered = false
    ): ?AiKillSwitch {
        $query = AiKillSwitch::query()
            ->where('scope', 'user')
            ->where('target_id', $targetId);

        if ($schoolId === null) {
            $query->whereNull('school_id');
        } else {
            $query->where('school_id', $schoolId);
        }

        $query->delete();

        if (! $killed) {
            return null;
        }

        return AiKillSwitch::create([
            'scope' => 'user',
            'target_id' => $targetId,
            'school_id' => $schoolId,
            'is_killed' => true,
            'reason' => $reason ?: 'Blocked by administrator.',
            'auto_triggered' => $autoTriggered,
            'triggered_by' => $actorId,
            'expires_at' => $expiresAt,
        ]);
    }

    public function removeSwitch(string $switchId, ?string $schoolId = null): bool
    {
        $query = AiKillSwitch::query()->where('id', $switchId);
        if ($schoolId !== null) {
            $query->where('school_id', $schoolId);
        }

        $deleted = $query->delete() > 0;
        Cache::forget(self::GLOBAL_CACHE_KEY);
        if ($schoolId !== null) {
            Cache::forget($this->schoolCacheKey($schoolId));
        }

        return $deleted;
    }

    public function recordDailyUsage(School $school, SchoolAiAgent $agent, int $tokens): void
    {
        $today = now()->toDateString();

        DB::transaction(function () use ($school, $agent, $today, $tokens): void {
            $fresh = SchoolAiAgent::query()->where('id', $agent->id)->lockForUpdate()->first();
            if ($fresh === null) {
                return;
            }

            $base = $fresh->tokens_today_date === $today ? (int) ($fresh->tokens_used_today ?? 0) : 0;
            $updated = $base + max(0, $tokens);

            $fresh->update([
                'tokens_today_date' => $today,
                'tokens_used_today' => $updated,
            ]);

            $dailyBudget = max(0, (int) ($fresh->daily_token_budget ?? 50000));
            if ($dailyBudget > 0 && $updated >= $dailyBudget) {
                $exists = AiKillSwitch::query()
                    ->where('scope', 'school')
                    ->where('school_id', $school->id)
                    ->active()
                    ->exists();

                if (! $exists) {
                    AiKillSwitch::create([
                        'scope' => 'school',
                        'school_id' => $school->id,
                        'target_id' => $school->id,
                        'is_killed' => true,
                        'reason' => "Daily AI token cap ({$dailyBudget} tokens) reached automatically.",
                        'auto_triggered' => true,
                        'expires_at' => now()->endOfDay(),
                    ]);
                    Cache::forget($this->schoolCacheKey($school->id));
                }
            }
        });
    }

    /**
     * Return full 3-tier status + today's top consumers for admin control center.
     *
     * @return array<string, mixed>
     */
    public function getDashboardStatus(?School $school = null): array
    {
        $global = $this->isGlobalKilled();
        $schoolStatus = null;
        $blockedUsers = [];
        $topConsumers = [];

        if ($school !== null) {
            $agent = SchoolAiAgent::forSchool($school);
            $schoolStatus = $this->isSchoolKilled($school, $agent);
            $schoolStatus['per_user_daily_token_limit'] = (int) ($agent->per_user_daily_token_limit ?? 5000);
            $schoolStatus['per_user_daily_request_limit'] = (int) ($agent->per_user_daily_request_limit ?? 30);

            $blockedUsers = AiKillSwitch::query()
                ->where('scope', 'user')
                ->where(function ($q) use ($school): void {
                    $q->whereNull('school_id')
                        ->orWhere('school_id', $school->id);
                })
                ->active()
                ->orderByDesc('created_at')
                ->get();

            $startOfDay = now()->startOfDay();
            $topConsumers = AiAgentMessage::query()
                ->where('school_id', $school->id)
                ->where('role', 'assistant')
                ->where('created_at', '>=', $startOfDay)
                ->where(function ($q): void {
                    $q->whereNotNull('user_id')
                        ->orWhereNotNull('visitor_key');
                })
                ->selectRaw("COALESCE(user_id, visitor_key) as consumer_id, MAX(user_id) as user_id, MAX(visitor_key) as visitor_key, COUNT(*) as requests_today, COALESCE(SUM(total_tokens), 0) as tokens_today")
                ->groupBy('consumer_id')
                ->orderByDesc('tokens_today')
                ->limit(15)
                ->get()
                ->map(fn ($row): array => [
                    'consumer_id' => (string) $row->consumer_id,
                    'user_id' => $row->user_id,
                    'visitor_key' => $row->visitor_key,
                    'requests_today' => (int) $row->requests_today,
                    'tokens_today' => (int) $row->tokens_today,
                ])
                ->values()
                ->all();
        } else {
            $blockedUsers = AiKillSwitch::query()
                ->where('scope', 'user')
                ->whereNull('school_id')
                ->active()
                ->orderByDesc('created_at')
                ->get();
        }

        return [
            'global' => $global,
            'school' => $schoolStatus,
            'blocked_users' => $blockedUsers,
            'top_consumers_today' => $topConsumers,
        ];
    }

    private function schoolCacheKey(string $schoolId): string
    {
        return "ai_kill_switch:school:{$schoolId}";
    }
}
