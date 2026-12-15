<?php

namespace App\Http\Controllers\Api\Saas;

use App\Http\Controllers\Controller;
use App\Models\Group;
use App\Models\Product;
use App\Models\School;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class PublicCatalogController extends Controller
{
    public function catalog(string $slug): JsonResponse
    {
        $school = School::query()
            ->where('slug', $slug)
            ->where('status', 'active')
            ->with([
                'departments' => fn ($q) => $q
                    ->where('is_active', true)
                    ->orderBy('sort_order')
                    ->orderBy('created_at'),
            ])
            ->first();

        if (! $school) {
            return response()->json(['message' => 'School not found.'], 404);
        }

        $schoolSummary = [
            'id' => $school->id,
            'name' => $school->name,
            'slug' => $school->slug,
            'domain' => $school->domain,
            'tagline' => $school->tagline,
            'description' => $school->description,
            'logo_url' => $school->logo_url,
            'primary_color' => $school->primary_color,
            'secondary_color' => $school->secondary_color,
            'status' => $school->status,
            'module_scopes' => $school->moduleScopes(),
            'departments' => $school->departments->map(fn ($dept): array => [
                'id' => $dept->id,
                'name' => $dept->name,
                'slug' => $dept->slug,
                'type' => $dept->type,
                'description' => $dept->description,
                'icon' => $dept->icon,
                'accent_color' => $dept->accent_color,
                'sort_order' => $dept->sort_order,
            ])->values()->all(),
        ];

        $groups = Group::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->where(function ($q): void {
                $q->whereNull('type')->orWhere('type', '!=', 'dawarat');
            })
            ->with([
                'level' => fn ($q) => $q->withoutGlobalScope('tenant')->select(['id', 'education', 'specialty', 'year']),
                'department:id,name,slug,type',
                'teacher:id,user_id',
                'teacher.user:id,firstname,lastname',
                'sessions:id,group_id,classroom,status,starts_at,ends_at,repeating,type',
            ])
            ->withCount('students')
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function (Group $group): array {
                $enrolledCount = (int) ($group->students_count ?? $group->students()->count());
                $capacity = (int) ($group->capacity ?? 0);
                $remainingSeats = max(0, $capacity - $enrolledCount);

                return [
                    'id' => $group->id,
                    'school_id' => $group->school_id,
                    'department_id' => $group->department_id,
                    'department' => $group->department ? [
                        'id' => $group->department->id,
                        'name' => $group->department->name,
                        'slug' => $group->department->slug,
                        'type' => $group->department->type,
                    ] : null,
                    'name' => $group->name,
                    'module' => $group->module,
                    'type' => $group->type,
                    'annex' => $group->annex,
                    'capacity' => $capacity,
                    'enrolled_count' => $enrolledCount,
                    'remaining_seats' => $remainingSeats,
                    'price_per_month' => (float) ($group->price_per_month ?? 0),
                    'nb_session' => (int) ($group->nb_session ?? 0),
                    'level' => $group->level ? [
                        'id' => $group->level->id,
                        'education' => $group->level->education,
                        'specialty' => $group->level->specialty,
                        'year' => $group->level->year,
                    ] : null,
                    'teacher' => $this->formatTeacherSummary($group->teacher?->id, $group->teacher?->user),
                    'sessions' => $group->sessions->map(fn ($session): array => [
                        'id' => $session->id,
                        'classroom' => $session->classroom,
                        'status' => $session->status,
                        'starts_at' => $session->starts_at,
                        'ends_at' => $session->ends_at,
                        'repeating' => $session->repeating,
                        'type' => $session->type,
                    ])->values()->all(),
                ];
            })
            ->values()
            ->all();

        $dawarats = Group::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->where('type', 'dawarat')
            ->with([
                'level' => fn ($q) => $q->withoutGlobalScope('tenant')->select(['id', 'education', 'specialty', 'year']),
                'department:id,name,slug,type',
                'amphi' => fn ($q) => $q->withoutGlobalScope('tenant')->select(['id', 'name', 'location', 'capacity']),
                'teacher:id,user_id',
                'teacher.user:id,firstname,lastname',
                'sessions:id,group_id,classroom,status,starts_at,ends_at,repeating,type',
                'sessions.sessionTeachers' => fn ($q) => $q
                    ->withoutGlobalScope('tenant')
                    ->select(['id', 'schedule_session_id', 'teacher_id']),
                'sessions.sessionTeachers.teacher:id,user_id',
                'sessions.sessionTeachers.teacher.user:id,firstname,lastname',
            ])
            ->withCount([
                'tickets as tickets_count' => fn ($q) => $q
                    ->withoutGlobalScope('tenant')
                    ->where('tickets.school_id', $school->id)
                    ->where(function ($statusQ): void {
                        $statusQ->whereNull('status')
                            ->orWhereNotIn('status', ['canceled', 'cancelled']);
                    }),
            ])
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function (Group $dawarat): array {
                $ticketsCount = (int) ($dawarat->tickets_count ?? 0);
                $capacity = (int) ($dawarat->capacity ?? $dawarat->amphi?->capacity ?? 0);
                $remainingSeats = max(0, $capacity - $ticketsCount);

                return [
                    'id' => $dawarat->id,
                    'school_id' => $dawarat->school_id,
                    'department_id' => $dawarat->department_id,
                    'department' => $dawarat->department ? [
                        'id' => $dawarat->department->id,
                        'name' => $dawarat->department->name,
                        'slug' => $dawarat->department->slug,
                        'type' => $dawarat->department->type,
                    ] : null,
                    'name' => $dawarat->name,
                    'module' => $dawarat->module,
                    'type' => $dawarat->type,
                    'annex' => $dawarat->annex,
                    'capacity' => $capacity,
                    'tickets_count' => $ticketsCount,
                    'remaining_seats' => $remainingSeats,
                    'price_per_month' => (float) ($dawarat->price_per_month ?? 0),
                    'nb_session' => (int) ($dawarat->nb_session ?? 0),
                    'level' => $dawarat->level ? [
                        'id' => $dawarat->level->id,
                        'education' => $dawarat->level->education,
                        'specialty' => $dawarat->level->specialty,
                        'year' => $dawarat->level->year,
                    ] : null,
                    'amphi' => $dawarat->amphi ? [
                        'id' => $dawarat->amphi->id,
                        'name' => $dawarat->amphi->name,
                        'location' => $dawarat->amphi->location,
                        'capacity' => (int) ($dawarat->amphi->capacity ?? 0),
                    ] : null,
                    'teacher' => $this->formatTeacherSummary($dawarat->teacher?->id, $dawarat->teacher?->user),
                    'sessions' => $dawarat->sessions->map(fn ($session): array => [
                        'id' => $session->id,
                        'classroom' => $session->classroom,
                        'status' => $session->status,
                        'starts_at' => $session->starts_at,
                        'ends_at' => $session->ends_at,
                        'repeating' => $session->repeating,
                        'type' => $session->type,
                        'session_teachers' => $session->sessionTeachers->map(fn ($st): array => [
                            'id' => $st->id,
                            'teacher_id' => $st->teacher_id,
                            'teacher' => $this->formatTeacherSummary($st->teacher?->id, $st->teacher?->user),
                        ])->values()->all(),
                    ])->values()->all(),
                ];
            })
            ->values()
            ->all();

        $products = Product::withoutGlobalScope('tenant')
            ->where('school_id', $school->id)
            ->with([
                'department:id,name,slug,type',
                'authorTeacher:id,user_id',
                'authorTeacher.user:id,firstname,lastname',
                'pictures:id,url,fileable_id,fileable_type',
            ])
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function (Product $product): array {
                $authorUser = $product->authorTeacher?->user;

                return [
                    'id' => $product->id,
                    'school_id' => $product->school_id,
                    'department_id' => $product->department_id,
                    'department' => $product->department ? [
                        'id' => $product->department->id,
                        'name' => $product->department->name,
                        'slug' => $product->department->slug,
                        'type' => $product->department->type,
                    ] : null,
                    'name' => $product->name,
                    'description' => $product->description,
                    'level' => $product->level,
                    'tags' => $product->tags,
                    'ownership_type' => $product->ownership_type ?: 'school',
                    'author_name' => $product->author_name,
                    'author_teacher' => $this->formatTeacherSummary($product->authorTeacher?->id, $authorUser),
                    'price' => (float) ($product->price ?? 0),
                    'qte' => (int) ($product->qte ?? 0),
                    'pictures' => $product->pictures->map(fn ($pic): array => [
                        'id' => $pic->id,
                        'url' => $pic->url,
                    ])->values()->all(),
                ];
            })
            ->values()
            ->all();

        return response()->json([
            'school' => $schoolSummary,
            'groups' => $groups,
            'dawarats' => $dawarats,
            'products' => $products,
        ], 200);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function formatTeacherSummary(?string $teacherId, ?User $user): ?array
    {
        if (! $teacherId && ! $user) {
            return null;
        }

        $name = trim(($user?->firstname ?? '') . ' ' . ($user?->lastname ?? ''));

        return [
            'id' => $teacherId,
            'user' => $user ? [
                'id' => $user->id,
                'firstname' => $user->firstname,
                'lastname' => $user->lastname,
                'name' => $name,
            ] : null,
        ];
    }
}
