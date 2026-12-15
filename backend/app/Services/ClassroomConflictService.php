<?php

namespace App\Services;

use App\Models\Group;
use App\Models\Session;
use Carbon\Carbon;
use Illuminate\Support\Collection;

class ClassroomConflictService
{
    /**
     * Find conflicting schedule sessions in the same school & classroom across ALL departments.
     *
     * @return array<string, mixed>|null
     */
    public function findConflict(
        string $schoolId,
        string $classroom,
        Carbon $startsAt,
        Carbon $endsAt,
        string $repeating = 'once',
        ?string $ignoreSessionId = null
    ): ?array {
        $normalizedRoom = mb_strtolower(trim($classroom));
        if ($normalizedRoom === '') {
            return null;
        }

        $sessions = Session::query()
            ->whereHas('group', fn ($q) => $q->withoutGlobalScope('tenant')->where('school_id', $schoolId))
            ->when($ignoreSessionId, fn ($q) => $q->where('id', '!=', $ignoreSessionId))
            ->whereRaw('LOWER(TRIM(classroom)) = ?', [$normalizedRoom])
            ->with([
                'group' => fn ($q) => $q->withoutGlobalScope('tenant')->with('department:id,name,location_type'),
                'exceptions',
            ])
            ->get();

        foreach ($sessions as $existing) {
            if (! $existing->starts_at || ! $existing->ends_at) {
                continue;
            }

            if ($this->sessionsCollide($existing, $startsAt, $endsAt, $repeating)) {
                $group = $existing->group;
                return [
                    'session_id' => $existing->id,
                    'classroom' => $existing->classroom,
                    'group_id' => $existing->group_id,
                    'group_name' => $group?->name ?: ($group?->module ?: 'Group'),
                    'department_id' => $group?->department_id,
                    'department_name' => $group?->department?->name ?? 'Global',
                    'starts_at' => (string) $existing->starts_at,
                    'ends_at' => (string) $existing->ends_at,
                    'repeating' => $existing->repeating,
                ];
            }
        }

        return null;
    }

    private function sessionsCollide(Session $existing, Carbon $candStart, Carbon $candEnd, string $candRepeating): bool
    {
        $exStart = Carbon::parse($existing->starts_at);
        $exEnd = Carbon::parse($existing->ends_at);
        $exRepeating = strtolower((string) ($existing->repeating ?: 'once'));
        $candRepeat = strtolower($candRepeating ?: 'once');

        $windowStart = $exStart->copy()->min($candStart)->startOfDay();
        $horizonDays = ($exRepeating === 'once' && $candRepeat === 'once') ? 1 : 60;
        $windowEnd = $windowStart->copy()->addDays($horizonDays)->endOfDay();

        $exOccs = $this->expandOccurrences($existing, $exStart->copy()->startOfDay(), $windowEnd);
        $candStub = new Session([
            'starts_at' => $candStart,
            'ends_at' => $candEnd,
            'repeating' => $candRepeat,
        ]);
        $candStub->setRelation('exceptions', collect());
        $candOccs = $this->expandOccurrences($candStub, $candStart->copy()->startOfDay(), $windowEnd);

        foreach ($exOccs as $a) {
            foreach ($candOccs as $b) {
                if ($a['starts_at']->lessThan($b['ends_at']) && $b['starts_at']->lessThan($a['ends_at'])) {
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * @return array<int, array{starts_at: Carbon, ends_at: Carbon}>
     */
    private function expandOccurrences(Session $session, Carbon $rangeStart, Carbon $rangeEnd): array
    {
        $start = Carbon::parse($session->starts_at);
        $end = Carbon::parse($session->ends_at);
        $duration = max(60, $end->getTimestamp() - $start->getTimestamp());
        $repeating = strtolower((string) ($session->repeating ?: 'once'));

        /** @var Collection $exceptions */
        $exceptions = $session->relationLoaded('exceptions') ? $session->exceptions : collect();
        $exceptionDates = $exceptions->map(fn ($e) => Carbon::parse($e->date)->format('Y-m-d'))->flip();

        if (! in_array($repeating, ['daily', 'weekly', 'monthly'], true)) {
            if ($exceptionDates->has($start->format('Y-m-d'))) {
                return [];
            }

            return [['starts_at' => $start, 'ends_at' => $start->copy()->addSeconds($duration)]];
        }

        $cursor = $start->copy();
        $out = [];
        $guard = 0;
        while ($cursor->lessThanOrEqualTo($rangeEnd) && $guard < 65) {
            $guard++;
            if ($cursor->greaterThanOrEqualTo($rangeStart) && ! $exceptionDates->has($cursor->format('Y-m-d'))) {
                $out[] = [
                    'starts_at' => $cursor->copy(),
                    'ends_at' => $cursor->copy()->addSeconds($duration),
                ];
            }
            if ($repeating === 'daily') {
                $cursor->addDay();
            } elseif ($repeating === 'weekly') {
                $cursor->addWeek();
            } else {
                $cursor->addMonth();
            }
        }

        return $out;
    }
}
