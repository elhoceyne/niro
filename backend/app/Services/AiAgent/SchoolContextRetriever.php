<?php

namespace App\Services\AiAgent;

use App\Models\Department;
use App\Models\Group;
use App\Models\Product;
use App\Models\School;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class SchoolContextRetriever
{
    /**
     * Stage 2 strict per-school, token-budgeted retrieval.
     *
     * @param  array<int, string>  $domains
     * @param  array<int, string>  $terms
     * @return array{
     *     context: string,
     *     sources: array<int, array{type: string, title: string, url: ?string}>
     * }
     */
    public function retrieve(
        School $school,
        array $domains,
        array $terms = [],
        ?Department $department = null,
        int $maxChars = 2400
    ): array {
        $domains = array_values(array_unique($domains));
        if (empty($domains)) {
            $domains = ['school_info'];
        }

        $sections = [];
        $sources = [];
        $seenSources = [];
        $usedChars = 0;

        foreach ($domains as $domain) {
            $remaining = $maxChars - $usedChars;
            if ($remaining < 80) {
                break;
            }

            $result = match ($domain) {
                'school_info' => $this->retrieveSchoolInfo($school, $department),
                'departments' => $this->retrieveDepartments($school, $terms, $department),
                'programs' => $this->retrievePrograms($school, $terms, $department),
                'teachers' => $this->retrieveTeachers($school, $terms, $department),
                'library' => $this->retrieveLibrary($school, $terms, $department),
                'dawarat' => $this->retrieveDawarat($school, $terms, $department),
                default => ['text' => '', 'sources' => []],
            };

            $block = trim((string) ($result['text'] ?? ''));
            if ($block === '') {
                continue;
            }

            if ($usedChars > 0) {
                $remaining -= 2; // "\n\n" separator
                if ($remaining < 60) {
                    break;
                }
            }

            if (mb_strlen($block) > $remaining) {
                $block = $this->truncateToLineBoundary($block, $remaining);
            }

            if ($block === '') {
                continue;
            }

            $sections[] = $block;
            $usedChars += ($usedChars > 0 ? 2 : 0) + mb_strlen($block);

            foreach (($result['sources'] ?? []) as $source) {
                $key = ($source['type'] ?? '') . '|' . ($source['title'] ?? '');
                if (! isset($seenSources[$key])) {
                    $seenSources[$key] = true;
                    $sources[] = $source;
                }
            }
        }

        return [
            'context' => implode("\n\n", $sections),
            'sources' => array_slice($sources, 0, 12),
        ];
    }

    /**
     * @return array{text: string, sources: array<int, array{type: string, title: string, url: ?string}>}
     */
    private function retrieveSchoolInfo(School $school, ?Department $department): array
    {
        $lines = ['[SCHOOL_INFO]'];
        $parts = ["Name: {$school->name}", "Slug: {$school->slug}"];

        if (! empty($school->tagline)) {
            $parts[] = 'Tagline: ' . Str::limit((string) $school->tagline, 100);
        }

        if (! empty($school->domain)) {
            $parts[] = "Domain: {$school->domain}";
        }

        $lines[] = implode(' | ', $parts);

        if (! empty($school->description)) {
            $lines[] = 'About: ' . Str::limit(trim((string) $school->description), 220);
        }

        $settings = is_array($school->settings) ? $school->settings : [];
        $contactParts = [];
        foreach (['address', 'phone', 'contact_phone', 'email', 'contact_email', 'hours', 'opening_hours', 'location'] as $key) {
            if (! empty($settings[$key]) && is_scalar($settings[$key])) {
                $contactParts[] = "{$key}: " . Str::limit((string) $settings[$key], 80);
            }
        }
        if (! empty($contactParts)) {
            $lines[] = 'Contact: ' . implode(' | ', $contactParts);
        }

        if ($department !== null) {
            $deptLine = "Active Department: {$department->name} | type: {$department->type}";
            if (! empty($department->description)) {
                $deptLine .= ' | ' . Str::limit((string) $department->description, 100);
            }
            $lines[] = $deptLine;
        }

        return [
            'text' => implode("\n", $lines),
            'sources' => [[
                'type' => 'school_info',
                'title' => $school->name,
                'url' => "/s/{$school->slug}",
            ]],
        ];
    }

    /**
     * @param  array<int, string>  $terms
     * @return array{text: string, sources: array<int, array{type: string, title: string, url: ?string}>}
     */
    private function retrieveDepartments(School $school, array $terms, ?Department $department): array
    {
        $baseQuery = Department::query()
            ->where('school_id', $school->id)
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('name');

        $rows = $this->applyTermFilterWithFallback(
            $baseQuery,
            $terms,
            ['name', 'type', 'description', 'slug'],
            8
        );

        if ($rows->isEmpty() && $department !== null && $department->school_id === $school->id) {
            $rows = collect([$department]);
        }

        if ($rows->isEmpty()) {
            return [
                'text' => "[DEPARTMENTS]\nNo active departments listed.",
                'sources' => [],
            ];
        }

        $lines = ['[DEPARTMENTS]'];
        $sources = [];

        foreach ($rows as $dept) {
            $desc = ! empty($dept->description) ? ' | ' . Str::limit(trim((string) $dept->description), 80) : '';
            $lines[] = "- {$dept->name} | type: {$dept->type} | slug: {$dept->slug}{$desc}";
            $sources[] = [
                'type' => 'department',
                'title' => $dept->name,
                'url' => "/s/{$school->slug}/{$dept->slug}",
            ];
        }

        return [
            'text' => implode("\n", $lines),
            'sources' => $sources,
        ];
    }

    /**
     * @param  array<int, string>  $terms
     * @return array{text: string, sources: array<int, array{type: string, title: string, url: ?string}>}
     */
    private function retrievePrograms(School $school, array $terms, ?Department $department): array
    {
        $baseQuery = Group::withoutTenantScope()
            ->where('school_id', $school->id)
            ->where(function (Builder $q): void {
                $q->whereNull('type')->orWhere('type', '!=', 'dawarat');
            })
            ->with([
                'level',
                'teacher.user:id,firstname,lastname',
                'department:id,name,slug',
                'sessions' => fn ($q) => $q->orderBy('starts_at')->limit(2),
            ]);

        $rows = $this->fetchPrioritizingDepartment(
            $baseQuery,
            $department,
            $terms,
            ['name', 'module', 'type'],
            8,
            function (Builder $q, string $like): void {
                $q->orWhereHas('level', function (Builder $lq) use ($like): void {
                    $lq->whereRaw("LOWER(COALESCE(education, '')) LIKE ?", [$like])
                        ->orWhereRaw("LOWER(COALESCE(specialty, '')) LIKE ?", [$like]);
                });
            }
        );

        if ($rows->isEmpty()) {
            return [
                'text' => "[PROGRAMS]\nNo active programs/groups found for this school.",
                'sources' => [],
            ];
        }

        $lines = ['[PROGRAMS]'];
        $sources = [];

        foreach ($rows as $group) {
            $levelStr = $this->formatLevel($group->level);
            $teacherName = $this->formatTeacherName($group->teacher?->user);
            $sessionStr = $this->formatSessions($group->sessions);
            $deptName = $group->department?->name;
            $deptSlug = $group->department?->slug ?? $department?->slug;

            $parts = [
                "- {$group->name}",
                "module: {$group->module}",
                $levelStr !== '' ? "level: {$levelStr}" : null,
                "price: {$group->price_per_month}/mo",
                "sessions: {$group->nb_session}",
                $teacherName !== '' ? "teacher: {$teacherName}" : null,
                $sessionStr !== '' ? "schedule: {$sessionStr}" : null,
                $deptName ? "dept: {$deptName}" : null,
            ];

            $lines[] = implode(' | ', array_filter($parts));
            $sources[] = [
                'type' => 'program',
                'title' => "{$group->name} ({$group->module})",
                'url' => $deptSlug ? "/s/{$school->slug}/{$deptSlug}#programs" : "/s/{$school->slug}#programs",
            ];
        }

        return [
            'text' => implode("\n", $lines),
            'sources' => $sources,
        ];
    }

    /**
     * @param  array<int, string>  $terms
     * @return array{text: string, sources: array<int, array{type: string, title: string, url: ?string}>}
     */
    private function retrieveTeachers(School $school, array $terms, ?Department $department): array
    {
        $baseQuery = User::query()
            ->where('role', 'teacher')
            ->with(['teacher'])
            ->select(['id', 'firstname', 'lastname', 'role', 'school_id', 'department_id'])
            ->where(function (Builder $q) use ($school): void {
                $q->where('school_id', $school->id)
                    ->orWhereExists(function ($sub) use ($school): void {
                        $sub->selectRaw('1')
                            ->from('school_user')
                            ->whereColumn('school_user.user_id', 'users.id')
                            ->where('school_user.school_id', $school->id);
                    });
            });

        $scopedQuery = clone $baseQuery;
        if ($department !== null) {
            $deptQuery = (clone $baseQuery)->where(function (Builder $q) use ($school, $department): void {
                $q->where('department_id', $department->id)
                    ->orWhereExists(function ($sub) use ($school, $department): void {
                        $sub->selectRaw('1')
                            ->from('school_user')
                            ->whereColumn('school_user.user_id', 'users.id')
                            ->where('school_user.school_id', $school->id)
                            ->where('school_user.department_id', $department->id);
                    });
            });

            if ((clone $deptQuery)->exists()) {
                $scopedQuery = $deptQuery;
            }
        }

        $rows = $this->applyTermFilterWithFallback(
            $scopedQuery,
            $terms,
            ['firstname', 'lastname'],
            8,
            function (Builder $q, string $like): void {
                $q->orWhereHas('teacher', function (Builder $tq) use ($like): void {
                    $tq->whereRaw("LOWER(COALESCE(modules, '')) LIKE ?", [$like])
                        ->orWhereRaw("LOWER(COALESCE(levels, '')) LIKE ?", [$like]);
                });
            }
        );

        if ($rows->isEmpty()) {
            return [
                'text' => "[TEACHERS]\nNo teachers listed for this school.",
                'sources' => [],
            ];
        }

        $lines = ['[TEACHERS]'];
        $sources = [];
        $url = $department ? "/s/{$school->slug}/{$department->slug}#teachers" : "/s/{$school->slug}#teachers";

        foreach ($rows as $user) {
            $fullName = trim("{$user->firstname} {$user->lastname}");
            $modules = trim((string) ($user->teacher?->modules ?? ''));
            $levels = trim((string) ($user->teacher?->levels ?? ''));

            $parts = ["- {$fullName}"];
            if ($modules !== '') {
                $parts[] = 'modules: ' . Str::limit($modules, 60);
            }
            if ($levels !== '') {
                $parts[] = 'levels: ' . Str::limit($levels, 60);
            }

            $lines[] = implode(' | ', $parts);
            $sources[] = [
                'type' => 'teacher',
                'title' => $fullName,
                'url' => $url,
            ];
        }

        return [
            'text' => implode("\n", $lines),
            'sources' => $sources,
        ];
    }

    /**
     * @param  array<int, string>  $terms
     * @return array{text: string, sources: array<int, array{type: string, title: string, url: ?string}>}
     */
    private function retrieveLibrary(School $school, array $terms, ?Department $department): array
    {
        $baseQuery = Product::withoutTenantScope()
            ->where('school_id', $school->id)
            ->with(['department:id,name,slug']);

        $rows = $this->fetchPrioritizingDepartment(
            $baseQuery,
            $department,
            $terms,
            ['name', 'description', 'level', 'tags'],
            8
        );

        if ($rows->isEmpty()) {
            return [
                'text' => "[LIBRARY_STORE]\nNo books or library products listed for this school.",
                'sources' => [],
            ];
        }

        $lines = ['[LIBRARY_STORE]'];
        $sources = [];

        foreach ($rows as $product) {
            $deptSlug = $product->department?->slug ?? $department?->slug;
            $parts = [
                "- {$product->name}",
                "price: {$product->price}",
                "stock: {$product->qte}",
                ! empty($product->level) ? "level: {$product->level}" : null,
                ! empty($product->tags) ? 'tags: ' . Str::limit((string) $product->tags, 40) : null,
                ! empty($product->description) ? Str::limit(trim((string) $product->description), 70) : null,
            ];

            $lines[] = implode(' | ', array_filter($parts));
            $sources[] = [
                'type' => 'library',
                'title' => $product->name,
                'url' => $deptSlug ? "/s/{$school->slug}/{$deptSlug}#library" : "/s/{$school->slug}#library",
            ];
        }

        return [
            'text' => implode("\n", $lines),
            'sources' => $sources,
        ];
    }

    /**
     * @param  array<int, string>  $terms
     * @return array{text: string, sources: array<int, array{type: string, title: string, url: ?string}>}
     */
    private function retrieveDawarat(School $school, array $terms, ?Department $department): array
    {
        $baseQuery = Group::withoutTenantScope()
            ->where('school_id', $school->id)
            ->where('type', 'dawarat')
            ->with([
                'level',
                'teacher.user:id,firstname,lastname',
                'amphi',
                'department:id,name,slug',
                'sessions' => fn ($q) => $q->orderBy('starts_at')->limit(2),
            ]);

        $rows = $this->fetchPrioritizingDepartment(
            $baseQuery,
            $department,
            $terms,
            ['name', 'module'],
            6,
            function (Builder $q, string $like): void {
                $q->orWhereHas('amphi', function (Builder $aq) use ($like): void {
                    $aq->whereRaw("LOWER(COALESCE(name, '')) LIKE ?", [$like])
                        ->orWhereRaw("LOWER(COALESCE(location, '')) LIKE ?", [$like]);
                });
            }
        );

        if ($rows->isEmpty()) {
            return [
                'text' => "[DAWARAT_WORKSHOPS]\nNo workshops or dawarat events currently listed.",
                'sources' => [],
            ];
        }

        $lines = ['[DAWARAT_WORKSHOPS]'];
        $sources = [];

        foreach ($rows as $dawra) {
            $levelStr = $this->formatLevel($dawra->level);
            $teacherName = $this->formatTeacherName($dawra->teacher?->user);
            $sessionStr = $this->formatSessions($dawra->sessions);
            $amphiStr = $dawra->amphi
                ? trim("{$dawra->amphi->name}" . (! empty($dawra->amphi->location) ? " ({$dawra->amphi->location})" : ''))
                : '';
            $deptSlug = $dawra->department?->slug ?? $department?->slug;

            $parts = [
                "- {$dawra->name}",
                "module: {$dawra->module}",
                $levelStr !== '' ? "level: {$levelStr}" : null,
                "price: {$dawra->price_per_month}",
                "capacity: {$dawra->capacity}",
                $amphiStr !== '' ? "amphi: {$amphiStr}" : null,
                $teacherName !== '' ? "teacher: {$teacherName}" : null,
                $sessionStr !== '' ? "date: {$sessionStr}" : null,
            ];

            $lines[] = implode(' | ', array_filter($parts));
            $sources[] = [
                'type' => 'dawarat',
                'title' => "{$dawra->name} ({$dawra->module})",
                'url' => $deptSlug ? "/s/{$school->slug}/{$deptSlug}#dawarat" : "/s/{$school->slug}#dawarat",
            ];
        }

        return [
            'text' => implode("\n", $lines),
            'sources' => $sources,
        ];
    }

    /**
     * @param  Builder<\Illuminate\Database\Eloquent\Model>  $baseQuery
     * @param  array<int, string>  $terms
     * @param  array<int, string>  $columns
     * @param  callable(Builder<\Illuminate\Database\Eloquent\Model>, string): void|null  $extraTermFilter
     * @return Collection<int, mixed>
     */
    private function fetchPrioritizingDepartment(
        Builder $baseQuery,
        ?Department $department,
        array $terms,
        array $columns,
        int $limit,
        ?callable $extraTermFilter = null
    ): Collection {
        if ($department !== null) {
            $deptQuery = (clone $baseQuery)->where('department_id', $department->id);
            if ((clone $deptQuery)->exists()) {
                return $this->applyTermFilterWithFallback($deptQuery, $terms, $columns, $limit, $extraTermFilter);
            }
        }

        return $this->applyTermFilterWithFallback($baseQuery, $terms, $columns, $limit, $extraTermFilter);
    }

    /**
     * @param  Builder<\Illuminate\Database\Eloquent\Model>  $baseQuery
     * @param  array<int, string>  $terms
     * @param  array<int, string>  $columns
     * @param  callable(Builder<\Illuminate\Database\Eloquent\Model>, string): void|null  $extraTermFilter
     * @return Collection<int, mixed>
     */
    private function applyTermFilterWithFallback(
        Builder $baseQuery,
        array $terms,
        array $columns,
        int $limit,
        ?callable $extraTermFilter = null
    ): Collection {
        $filteredTerms = array_values(array_filter($terms, fn (string $t): bool => mb_strlen(trim($t)) >= 2));

        if (! empty($filteredTerms)) {
            $termQuery = (clone $baseQuery)->where(function (Builder $q) use ($filteredTerms, $columns, $extraTermFilter): void {
                foreach ($filteredTerms as $term) {
                    $like = '%' . mb_strtolower($term, 'UTF-8') . '%';
                    foreach ($columns as $col) {
                        $q->orWhereRaw("LOWER(COALESCE({$col}, '')) LIKE ?", [$like]);
                    }
                    if ($extraTermFilter !== null) {
                        $extraTermFilter($q, $like);
                    }
                }
            });

            $matched = $termQuery->limit($limit)->get();
            if ($matched->isNotEmpty()) {
                return $matched;
            }
        }

        return (clone $baseQuery)->limit($limit)->get();
    }

    private function formatLevel(mixed $level): string
    {
        if (! $level) {
            return '';
        }

        return trim(implode(' ', array_filter([
            $level->year ?? null,
            $level->education ?? null,
            $level->specialty ?? null,
        ])));
    }

    private function formatTeacherName(mixed $user): string
    {
        if (! $user) {
            return '';
        }

        return trim(($user->firstname ?? '') . ' ' . ($user->lastname ?? ''));
    }

    private function formatSessions(mixed $sessions): string
    {
        if (! $sessions || $sessions->isEmpty()) {
            return '';
        }

        $formatted = [];
        foreach ($sessions as $session) {
            $slot = trim((string) ($session->starts_at ?? ''));
            if (! empty($session->ends_at)) {
                $slot .= ' -> ' . $session->ends_at;
            }
            if (! empty($session->classroom)) {
                $slot .= " ({$session->classroom})";
            }
            if ($slot !== '') {
                $formatted[] = $slot;
            }
        }

        return implode('; ', $formatted);
    }

    private function truncateToLineBoundary(string $text, int $maxChars): string
    {
        if (mb_strlen($text) <= $maxChars) {
            return $text;
        }

        $slice = mb_substr($text, 0, $maxChars);
        $lastNewline = mb_strrpos($slice, "\n");
        if ($lastNewline !== false && $lastNewline > 20) {
            return rtrim(mb_substr($slice, 0, $lastNewline));
        }

        return rtrim($slice);
    }
}
