<?php

namespace App\Services\AiAgent;

use App\Models\AiAgentMessage;
use App\Models\AiAgentSession;
use App\Models\Department;
use App\Models\School;
use App\Models\SchoolAiAgent;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SchoolAgentOrchestrator
{
    private const BASELINE_FULL_CATALOG_TOKENS = 1800;

    public function __construct(
        private readonly MessagePreFilter $preFilter,
        private readonly IntentRouter $intentRouter,
        private readonly SchoolContextRetriever $contextRetriever,
        private readonly GeminiClient $geminiClient,
        private readonly AiKillSwitchService $killSwitch,
    ) {}

    /**
     * Coordinate Stage 0 -> Stage 1 -> Stage 2 -> Stage 3 pipeline with telemetry and persistence.
     *
     * @return array{
     *     reply: string,
     *     session_id: string,
     *     routing: array{
     *         decision: string,
     *         domains: array<int, string>,
     *         cache_hit: bool,
     *         prompt_tokens: int,
     *         completion_tokens: int,
     *         total_tokens: int,
     *         estimated_tokens_saved: int,
     *         latency_ms: int
     *     },
     *     sources: array<int, array<string, mixed>>,
     *     trace?: array<string, mixed>
     * }
     */
    public function handleMessage(
        School $school,
        string $message,
        ?Department $department = null,
        ?string $sessionId = null,
        ?string $visitorKey = null,
        ?string $userId = null,
        bool $includeTrace = false
    ): array {
        $startedAt = microtime(true);
        $agent = SchoolAiAgent::forSchool($school);
        $session = $this->resolveOrCreateSession($school, $department, $sessionId, $visitorKey, $userId, $message);

        // Stage 0: Deterministic Pre-Filter + 3-Tier Kill Switches (0 LLM tokens)
        $pre = $this->preFilter->evaluate($school, $agent, $message, $department, $userId, $visitorKey);
        if ($pre !== null) {
            $latencyMs = $this->elapsedMs($startedAt);
            $saved = self::BASELINE_FULL_CATALOG_TOKENS;

            $this->persistExchange(
                $school,
                $session,
                $agent,
                $message,
                $pre['reply'],
                $pre['decision'],
                [],
                $pre['sources'] ?? [],
                0,
                0,
                0,
                $saved,
                $latencyMs,
                $userId,
                $visitorKey
            );

            return $this->buildResponse(
                $pre['reply'],
                $session->id,
                $pre['decision'],
                [],
                (bool) ($pre['cache_hit'] ?? false),
                0,
                0,
                0,
                $saved,
                $latencyMs,
                $pre['sources'] ?? [],
                $includeTrace ? [
                    'stage' => 'stage_0_prefilter',
                    'method' => $pre['decision'],
                    'context_chars' => 0,
                ] : null
            );
        }

        // Stage 1: Intent Router
        try {
            $route = $this->intentRouter->route($agent, $message, $department);
        } catch (AiKillSwitchException $e) {
            return $this->blockedByKillSwitch($school, $session, $agent, $message, $e, $startedAt, $userId, $visitorKey, $includeTrace);
        }
        $routerTokens = (int) ($route['router_tokens'] ?? 0);

        if (! ($route['relevant'] ?? false)) {
            $latencyMs = $this->elapsedMs($startedAt);
            $saved = max(0, self::BASELINE_FULL_CATALOG_TOKENS - $routerTokens);
            $reply = "I'm the assistant for {$school->name} and can only help with questions about our departments, programs, schedules, teachers, workshops (dawarat), library store, and admissions.";

            $this->persistExchange(
                $school,
                $session,
                $agent,
                $message,
                $reply,
                'blocked_off_topic',
                [],
                [],
                $routerTokens,
                0,
                $routerTokens,
                $saved,
                $latencyMs,
                $userId,
                $visitorKey
            );

            return $this->buildResponse(
                $reply,
                $session->id,
                'blocked_off_topic',
                [],
                false,
                $routerTokens,
                0,
                $routerTokens,
                $saved,
                $latencyMs,
                [],
                $includeTrace ? [
                    'stage' => 'stage_1_router',
                    'method' => $route['method'] ?? 'keyword_off_topic',
                    'router_tokens' => $routerTokens,
                    'context_chars' => 0,
                ] : null
            );
        }

        // Stage 2: Strict Per-School Token-Budgeted Retrieval
        $domains = $route['domains'] ?? ['school_info'];
        $terms = $route['terms'] ?? [];
        $retrieved = $this->contextRetriever->retrieve($school, $domains, $terms, $department, 2400);
        $contextText = $retrieved['context'];
        $sources = $retrieved['sources'];

        // Stage 3: Grounded Generation
        $historyContents = $this->buildConversationContents($session, $message);
        $systemInstruction = $this->buildSystemInstruction($school, $agent, $department, $contextText);

        try {
            $generated = $this->geminiClient->generate(
                $systemInstruction,
                $historyContents,
                [
                    'model' => $agent->model ?: (string) config('services.gemini.model', 'gemini-3.5-flash-lite'),
                    'temperature' => (float) $agent->temperature,
                    'maxOutputTokens' => (int) $agent->max_output_tokens,
                    'school' => $school,
                    'agent' => $agent,
                    'user_id' => $userId,
                    'visitor_key' => $visitorKey,
                ]
            );
        } catch (AiKillSwitchException $e) {
            return $this->blockedByKillSwitch($school, $session, $agent, $message, $e, $startedAt, $userId, $visitorKey, $includeTrace);
        } catch (\Throwable $e) {
            $fallbackText = trim($contextText) !== ''
                ? "Here is the verified information from {$school->name}:\n\n" . Str::limit(trim($contextText), 700)
                : "Our AI assistant is temporarily unavailable. Please browse the portal sections or contact {$school->name} administration for immediate help.";

            $latencyMs = $this->elapsedMs($startedAt);
            $this->persistExchange(
                $school,
                $session,
                $agent,
                $message,
                $fallbackText,
                'fallback_grounded',
                $domains,
                $sources,
                $routerTokens,
                0,
                $routerTokens,
                max(0, self::BASELINE_FULL_CATALOG_TOKENS - $routerTokens),
                $latencyMs,
                $userId,
                $visitorKey
            );

            return $this->buildResponse(
                $fallbackText,
                $session->id,
                'fallback_grounded',
                $domains,
                false,
                $routerTokens,
                0,
                $routerTokens,
                max(0, self::BASELINE_FULL_CATALOG_TOKENS - $routerTokens),
                $latencyMs,
                $sources,
                $includeTrace ? [
                    'stage' => 'stage_3_fallback',
                    'router_method' => $route['method'] ?? 'keyword',
                    'router_tokens' => $routerTokens,
                    'domains' => $domains,
                    'context_chars' => mb_strlen($contextText),
                    'error' => 'upstream_unavailable',
                ] : null
            );
        }

        $reply = trim((string) ($generated['text'] ?? ''));
        if ($reply === '') {
            $reply = "I couldn't find enough verified information in {$school->name}'s catalog to answer that. Please contact the school administration for further details.";
        }

        $promptTokens = $routerTokens + (int) ($generated['prompt_tokens'] ?? 0);
        $completionTokens = (int) ($generated['completion_tokens'] ?? 0);
        $totalTokens = $routerTokens + (int) ($generated['total_tokens'] ?? ((int) ($generated['prompt_tokens'] ?? 0) + $completionTokens));
        $estimatedSaved = max(0, self::BASELINE_FULL_CATALOG_TOKENS - $totalTokens);
        $latencyMs = $this->elapsedMs($startedAt);

        // Cache factual routed answers for 10 minutes
        $cacheKey = $this->preFilter->cacheKey($school->id, $department?->id, $this->preFilter->normalize($message));
        Cache::put($cacheKey, [
            'reply' => $reply,
            'sources' => $sources,
        ], now()->addMinutes(10));

        $this->persistExchange(
            $school,
            $session,
            $agent,
            $message,
            $reply,
            'routed_answer',
            $domains,
            $sources,
            $promptTokens,
            $completionTokens,
            $totalTokens,
            $estimatedSaved,
            $latencyMs,
            $userId,
            $visitorKey
        );

        return $this->buildResponse(
            $reply,
            $session->id,
            'routed_answer',
            $domains,
            false,
            $promptTokens,
            $completionTokens,
            $totalTokens,
            $estimatedSaved,
            $latencyMs,
            $sources,
            $includeTrace ? [
                'stage' => 'stage_3_generation',
                'router_method' => $route['method'] ?? 'keyword',
                'router_tokens' => $routerTokens,
                'terms' => $terms,
                'domains' => $domains,
                'context_chars' => mb_strlen($contextText),
                'context_preview' => Str::limit($contextText, 500),
                'model' => $generated['model'] ?? $agent->model,
            ] : null
        );
    }

    private function resolveOrCreateSession(
        School $school,
        ?Department $department,
        ?string $sessionId,
        ?string $visitorKey,
        ?string $userId,
        string $message
    ): AiAgentSession {
        if (! empty($sessionId)) {
            $existing = AiAgentSession::query()
                ->where('id', $sessionId)
                ->where('school_id', $school->id)
                ->first();

            if ($existing !== null) {
                return $existing;
            }
        }

        return AiAgentSession::create([
            'school_id' => $school->id,
            'department_id' => $department?->id,
            'visitor_key' => $visitorKey ? Str::limit($visitorKey, 120, '') : null,
            'user_id' => $userId,
            'title' => Str::limit(trim($message), 80),
        ]);
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function buildConversationContents(AiAgentSession $session, string $currentMessage): array
    {
        $recent = $session->messages()
            ->reorder()
            ->orderByDesc('created_at')
            ->orderByRaw("CASE WHEN role = 'assistant' THEN 0 ELSE 1 END")
            ->limit(4)
            ->get()
            ->reverse()
            ->values();

        $contents = [];
        foreach ($recent as $msg) {
            $role = $msg->role === 'assistant' ? 'model' : 'user';
            $text = Str::limit(trim((string) $msg->content), 400);
            if ($text === '') {
                continue;
            }

            // Ensure strictly alternating user/model turns if prior history has consecutive roles
            if (! empty($contents) && $contents[count($contents) - 1]['role'] === $role) {
                $contents[count($contents) - 1]['parts'][0]['text'] .= "\n" . $text;
                continue;
            }

            $contents[] = [
                'role' => $role,
                'parts' => [['text' => $text]],
            ];
        }

        if (! empty($contents) && $contents[0]['role'] === 'model') {
            array_shift($contents);
        }

        if (! empty($contents) && $contents[count($contents) - 1]['role'] === 'user') {
            $contents[count($contents) - 1]['parts'][0]['text'] .= "\n" . trim($currentMessage);
        } else {
            $contents[] = [
                'role' => 'user',
                'parts' => [['text' => trim($currentMessage)]],
            ];
        }

        return $contents;
    }

    private function buildSystemInstruction(
        School $school,
        SchoolAiAgent $agent,
        ?Department $department,
        string $contextText
    ): string {
        $lines = [
            "You are {$agent->name}, the official AI assistant for {$school->name}" . ($department ? " (Department: {$department->name})" : '') . '.',
        ];

        if (! empty($agent->persona)) {
            $lines[] = 'Persona: ' . trim((string) $agent->persona);
        }

        if ($agent->strict_grounding) {
            $lines[] = 'Strict Grounding Rules: Answer ONLY using the verified SCHOOL CONTEXT provided below. Do NOT invent prices, schedules, teacher names, courses, or policies. If the requested detail is not in the context, state clearly that it is not listed and invite the visitor to contact the school.';
        } else {
            $lines[] = 'Ground your answer in the verified SCHOOL CONTEXT provided below whenever applicable.';
        }

        $lines[] = 'Style: Be concise, helpful, and reply in the same language as the visitor (English, Arabic, or French).';
        $lines[] = '';
        $lines[] = '=== SCHOOL CONTEXT ===';
        $lines[] = $contextText !== '' ? $contextText : '[SCHOOL_INFO] No additional details available.';

        return implode("\n", $lines);
    }

    /**
     * @param  array<int, string>  $domains
     * @param  array<int, array<string, mixed>>  $sources
     */
    private function persistExchange(
        School $school,
        AiAgentSession $session,
        SchoolAiAgent $agent,
        string $userMessage,
        string $assistantReply,
        string $decision,
        array $domains,
        array $sources,
        int $promptTokens,
        int $completionTokens,
        int $totalTokens,
        int $estimatedTokensSaved,
        int $latencyMs,
        ?string $userId = null,
        ?string $visitorKey = null
    ): void {
        $now = now();

        AiAgentMessage::create([
            'session_id' => $session->id,
            'school_id' => $school->id,
            'user_id' => $userId,
            'visitor_key' => $visitorKey,
            'role' => 'user',
            'content' => $userMessage,
            'created_at' => $now,
        ]);

        AiAgentMessage::create([
            'session_id' => $session->id,
            'school_id' => $school->id,
            'user_id' => $userId,
            'visitor_key' => $visitorKey,
            'role' => 'assistant',
            'content' => $assistantReply,
            'route_decision' => $decision,
            'routed_domains' => $domains,
            'sources' => $sources,
            'prompt_tokens' => $promptTokens,
            'completion_tokens' => $completionTokens,
            'total_tokens' => $totalTokens,
            'estimated_tokens_saved' => $estimatedTokensSaved,
            'latency_ms' => $latencyMs,
            'created_at' => $now->copy()->addMillisecond(),
        ]);

        $filteredZeroIncrement = $totalTokens === 0 ? 1 : 0;

        SchoolAiAgent::query()
            ->where('id', $agent->id)
            ->update([
                'requests_total' => DB::raw('requests_total + 1'),
                'requests_filtered_zero_token' => DB::raw("requests_filtered_zero_token + {$filteredZeroIncrement}"),
                'tokens_used_month' => DB::raw("tokens_used_month + {$totalTokens}"),
            ]);

        if ($totalTokens > 0) {
            $this->killSwitch->recordDailyUsage($school, $agent, $totalTokens);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function blockedByKillSwitch(
        School $school,
        AiAgentSession $session,
        SchoolAiAgent $agent,
        string $message,
        AiKillSwitchException $exception,
        float $startedAt,
        ?string $userId,
        ?string $visitorKey,
        bool $includeTrace
    ): array {
        $latencyMs = $this->elapsedMs($startedAt);
        $saved = self::BASELINE_FULL_CATALOG_TOKENS;

        $this->persistExchange(
            $school,
            $session,
            $agent,
            $message,
            $exception->getMessage(),
            $exception->decision,
            [],
            [],
            0,
            0,
            0,
            $saved,
            $latencyMs,
            $userId,
            $visitorKey
        );

        return $this->buildResponse(
            $exception->getMessage(),
            $session->id,
            $exception->decision,
            [],
            false,
            0,
            0,
            0,
            $saved,
            $latencyMs,
            [],
            $includeTrace ? [
                'stage' => 'kill_switch_guard',
                'method' => $exception->decision,
                'context_chars' => 0,
            ] : null
        );
    }

    /**
     * @param  array<int, string>  $domains
     * @param  array<int, array<string, mixed>>  $sources
     * @param  array<string, mixed>|null  $trace
     * @return array<string, mixed>
     */
    private function buildResponse(
        string $reply,
        string $sessionId,
        string $decision,
        array $domains,
        bool $cacheHit,
        int $promptTokens,
        int $completionTokens,
        int $totalTokens,
        int $estimatedTokensSaved,
        int $latencyMs,
        array $sources,
        ?array $trace
    ): array {
        $response = [
            'reply' => $reply,
            'session_id' => $sessionId,
            'routing' => [
                'decision' => $decision,
                'domains' => $domains,
                'cache_hit' => $cacheHit,
                'prompt_tokens' => $promptTokens,
                'completion_tokens' => $completionTokens,
                'total_tokens' => $totalTokens,
                'estimated_tokens_saved' => $estimatedTokensSaved,
                'latency_ms' => $latencyMs,
            ],
            'sources' => $sources,
        ];

        if ($trace !== null) {
            $response['trace'] = $trace;
        }

        return $response;
    }

    private function elapsedMs(float $startedAt): int
    {
        return max(0, (int) round((microtime(true) - $startedAt) * 1000));
    }
}
