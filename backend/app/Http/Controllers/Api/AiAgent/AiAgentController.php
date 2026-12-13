<?php

namespace App\Http\Controllers\Api\AiAgent;

use App\Http\Controllers\Controller;
use App\Http\Requests\AiAgent\PublicChatRequest;
use App\Http\Requests\AiAgent\UpdateAiAgentRequest;
use App\Models\AiAgentMessage;
use App\Models\AiAgentSession;
use App\Models\Department;
use App\Models\School;
use App\Models\SchoolAiAgent;
use App\Models\User;
use App\Services\AiAgent\AiKillSwitchService;
use App\Services\AiAgent\SchoolAgentOrchestrator;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class AiAgentController extends Controller
{
    private const DOMAIN_QUICK_PROMPTS = [
        'departments' => 'What departments does this school offer?',
        'programs' => 'What academic programs and levels are available?',
        'teachers' => 'Tell me about the teachers and instructors.',
        'library' => 'What books or resources are in the library?',
        'dawarat' => 'What upcoming dawarat or workshops are available?',
        'school_info' => 'How can I contact the school or learn more?',
    ];

    public function __construct(
        private readonly SchoolAgentOrchestrator $orchestrator,
        private readonly AiKillSwitchService $killSwitch,
    ) {
    }

    public function publicConfig(string $schoolSlug): JsonResponse
    {
        $school = $this->findActiveSchoolBySlug($schoolSlug);
        $agent = SchoolAiAgent::forSchool($school);

        $globalStatus = $this->killSwitch->isGlobalKilled();
        $schoolStatus = $this->killSwitch->isSchoolKilled($school, $agent);
        $isKilled = (bool) ($globalStatus['killed'] || $schoolStatus['killed']);

        $allowedDomains = is_array($agent->allowed_domains)
            ? array_values($agent->allowed_domains)
            : [];

        return response()->json([
            'enabled' => (bool) $agent->enabled && ! $isKilled,
            'kill_switched' => $isKilled,
            'name' => $agent->name,
            'welcome_message' => $agent->welcome_message,
            'widget_color' => $agent->widget_color ?: $school->primary_color,
            'widget_position' => $agent->widget_position ?? 'bottom-right',
            'allowed_domains' => $allowedDomains,
            'quick_prompts' => $this->buildQuickPrompts($allowedDomains),
        ], 200);
    }

    public function publicChat(PublicChatRequest $request, string $schoolSlug): JsonResponse
    {
        $school = $this->findActiveSchoolBySlug($schoolSlug);
        $validated = $request->validated();
        $department = $this->resolveDepartment($school, $validated, true);
        $userId = $request->user('api')?->id ?? $request->user()?->id;

        $result = $this->orchestrator->handleMessage(
            school: $school,
            message: $validated['message'],
            department: $department,
            sessionId: $validated['session_id'] ?? null,
            visitorKey: $validated['visitor_key'] ?? null,
            userId: $userId ? (string) $userId : null,
            includeTrace: false,
        );

        return response()->json($result, 200);
    }

    public function show(Request $request, string $schoolId): JsonResponse
    {
        $school = School::findOrFail($schoolId);
        $this->authorizeSchoolAccess($request->user(), $school);

        $agent = SchoolAiAgent::forSchool($school);
        $agent->setAttribute('budget_usage_percent', $this->calculateBudgetUsagePercent($agent));

        return response()->json($agent, 200);
    }

    public function update(UpdateAiAgentRequest $request, string $schoolId): JsonResponse
    {
        $school = School::findOrFail($schoolId);
        $this->authorizeSchoolManagement($request->user(), $school);

        $agent = SchoolAiAgent::forSchool($school);
        $agent->update($request->validated());
        $agent->refresh();
        $agent->setAttribute('budget_usage_percent', $this->calculateBudgetUsagePercent($agent));

        return response()->json($agent, 200);
    }

    public function analytics(Request $request, string $schoolId): JsonResponse
    {
        $school = School::findOrFail($schoolId);
        $this->authorizeSchoolAccess($request->user(), $school);

        $agent = SchoolAiAgent::forSchool($school);
        $messagesTable = (new AiAgentMessage())->getTable();
        $columns = Schema::getColumnListing($messagesTable);

        $baseQuery = AiAgentMessage::query()->where('role', 'assistant');
        if (in_array('school_id', $columns, true)) {
            $baseQuery->where('school_id', $school->id);
        } else {
            $sessionsTable = (new AiAgentSession())->getTable();
            $baseQuery->whereIn('session_id', function ($sub) use ($sessionsTable, $school): void {
                $sub->select('id')
                    ->from($sessionsTable)
                    ->where('school_id', $school->id);
            });
        }

        $requestsTotal = (int) (clone $baseQuery)->count();
        $zeroTokenFiltered = $this->countZeroTokenMessages(clone $baseQuery, $columns);
        $zeroTokenRate = $requestsTotal > 0
            ? round(($zeroTokenFiltered / $requestsTotal) * 100, 2)
            : 0.0;

        $tokensUsedMonth = (int) ($agent->tokens_used_month ?? 0);
        $monthlyTokenBudget = (int) ($agent->monthly_token_budget ?? 0);
        $budgetUsagePercent = $this->calculateBudgetUsagePercent($agent);

        $totalTokensSaved = $this->sumTokensSaved(clone $baseQuery, $columns);
        $avgLatencyMs = in_array('latency_ms', $columns, true)
            ? round((float) ((clone $baseQuery)->avg('latency_ms') ?? 0), 2)
            : 0.0;

        $byDecision = [];
        if (in_array('decision', $columns, true)) {
            $decisionQuery = (clone $baseQuery)
                ->selectRaw('decision, COUNT(*) as count');
            if (in_array('tokens_saved', $columns, true)) {
                $decisionQuery->selectRaw('COALESCE(SUM(tokens_saved), 0) as tokens_saved');
            }
            $byDecision = $decisionQuery
                ->groupBy('decision')
                ->orderByDesc('count')
                ->get()
                ->map(function ($row) use ($columns): array {
                    $entry = [
                        'decision' => $row->decision ?? 'unknown',
                        'count' => (int) $row->count,
                    ];
                    if (in_array('tokens_saved', $columns, true)) {
                        $entry['tokens_saved'] = (int) $row->tokens_saved;
                    }

                    return $entry;
                })
                ->values()
                ->all();
        }

        $byDomain = [];
        if (in_array('domain', $columns, true)) {
            $byDomain = (clone $baseQuery)
                ->selectRaw('domain, COUNT(*) as count')
                ->groupBy('domain')
                ->orderByDesc('count')
                ->get()
                ->map(fn ($row): array => [
                    'domain' => $row->domain ?? 'general',
                    'count' => (int) $row->count,
                ])
                ->values()
                ->all();
        }

        $recentMessages = (clone $baseQuery)
            ->orderByDesc('created_at')
            ->limit(20)
            ->get()
            ->values()
            ->all();

        return response()->json([
            'summary' => [
                'requests_total' => $requestsTotal,
                'zero_token_filtered' => $zeroTokenFiltered,
                'zero_token_rate' => $zeroTokenRate,
                'tokens_used_month' => $tokensUsedMonth,
                'monthly_token_budget' => $monthlyTokenBudget,
                'budget_usage_percent' => $budgetUsagePercent,
                'total_tokens_saved' => $totalTokensSaved,
                'avg_latency_ms' => $avgLatencyMs,
            ],
            'by_decision' => $byDecision,
            'by_domain' => $byDomain,
            'recent_messages' => $recentMessages,
        ], 200);
    }

    public function testChat(PublicChatRequest $request, string $schoolId): JsonResponse
    {
        $school = School::findOrFail($schoolId);
        $this->authorizeSchoolAccess($request->user(), $school);

        $validated = $request->validated();
        $department = $this->resolveDepartment($school, $validated, false);

        $result = $this->orchestrator->handleMessage(
            school: $school,
            message: $validated['message'],
            department: $department,
            sessionId: $validated['session_id'] ?? null,
            visitorKey: $validated['visitor_key'] ?? null,
            userId: (string) $request->user()->id,
            includeTrace: true,
        );

        return response()->json($result, 200);
    }

    private function findActiveSchoolBySlug(string $schoolSlug): School
    {
        return School::query()
            ->where('slug', $schoolSlug)
            ->where('status', 'active')
            ->firstOrFail();
    }

    private function resolveDepartment(School $school, array $validated, bool $activeOnly): ?Department
    {
        if (!empty($validated['department_id'])) {
            $query = $school->departments()->where('id', $validated['department_id']);
            if ($activeOnly) {
                $query->where('is_active', true);
            }
            $department = $query->first();

            if (!$department) {
                throw new HttpResponseException(response()->json([
                    'message' => 'The selected department does not belong to this school.',
                ], 422));
            }

            return $department;
        }

        if (!empty($validated['department_slug'])) {
            $query = $school->departments()->where('slug', $validated['department_slug']);
            if ($activeOnly) {
                $query->where('is_active', true);
            }

            return $query->first();
        }

        return null;
    }

    private function buildQuickPrompts(array $allowedDomains): array
    {
        $prompts = [];
        foreach (array_unique($allowedDomains) as $domain) {
            if (isset(self::DOMAIN_QUICK_PROMPTS[$domain])) {
                $prompts[] = self::DOMAIN_QUICK_PROMPTS[$domain];
            }
        }

        return $prompts;
    }

    private function calculateBudgetUsagePercent(SchoolAiAgent $agent): float
    {
        $budget = (int) ($agent->monthly_token_budget ?? 0);
        if ($budget <= 0) {
            return 0.0;
        }

        $used = (int) ($agent->tokens_used_month ?? 0);

        return round(($used / $budget) * 100, 2);
    }

    private function countZeroTokenMessages($query, array $columns): int
    {
        if (in_array('is_zero_token', $columns, true)) {
            return (int) $query->where('is_zero_token', true)->count();
        }

        if (in_array('zero_token', $columns, true)) {
            return (int) $query->where('zero_token', true)->count();
        }

        if (in_array('total_tokens', $columns, true)) {
            return (int) $query->whereRaw('COALESCE(total_tokens, 0) = 0')->count();
        }

        if (in_array('tokens_used', $columns, true)) {
            return (int) $query->whereRaw('COALESCE(tokens_used, 0) = 0')->count();
        }

        if (in_array('input_tokens', $columns, true) && in_array('output_tokens', $columns, true)) {
            return (int) $query->whereRaw('COALESCE(input_tokens, 0) + COALESCE(output_tokens, 0) = 0')->count();
        }

        if (in_array('prompt_tokens', $columns, true) && in_array('completion_tokens', $columns, true)) {
            return (int) $query->whereRaw('COALESCE(prompt_tokens, 0) + COALESCE(completion_tokens, 0) = 0')->count();
        }

        return 0;
    }

    private function sumTokensSaved($query, array $columns): int
    {
        if (in_array('tokens_saved', $columns, true)) {
            return (int) $query->sum('tokens_saved');
        }

        if (in_array('estimated_tokens_saved', $columns, true)) {
            return (int) $query->sum('estimated_tokens_saved');
        }

        return 0;
    }

    private function authorizeSchoolAccess(?User $user, School $school): void
    {
        if (!$user) {
            abort(401, 'Unauthenticated.');
        }

        if ($user->role === 'admin' || $school->owner_id === $user->id) {
            return;
        }

        $isMember = $school->members()->where('users.id', $user->id)->exists();
        if (!$isMember) {
            abort(403, 'You do not have access to this school.');
        }
    }

    private function authorizeSchoolManagement(?User $user, School $school): void
    {
        if (!$user) {
            abort(401, 'Unauthenticated.');
        }

        if ($user->role === 'admin' || $school->owner_id === $user->id) {
            return;
        }

        $canManage = $school->members()
            ->where('users.id', $user->id)
            ->whereIn('school_user.role', ['owner', 'admin'])
            ->exists();

        if (!$canManage) {
            abort(403, 'You are not authorized to manage this school.');
        }
    }
}
