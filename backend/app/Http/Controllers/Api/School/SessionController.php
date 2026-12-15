<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Controller;
use App\Http\Requests\School\ExceptionSessionRequest;
use App\Http\Requests\School\UpdateSessionRequest;
use App\Models\Department;
use App\Models\ExceptionSession;
use App\Models\Room;
use App\Models\Session;
use App\Services\ClassroomConflictService;
use App\Services\TenantContext;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class SessionController extends Controller
{
    public function index()
    {
        $sessions = Session::with(["exceptions", "group.teacher.user", "group.level"])
            ->whereHas('group')
            ->get();
        return response()->json($sessions, 200);
    }

    public function show($id)
    {
        $session = Session::with(['group', 'exceptions'])->findOrFail($id);
        return response()->json($session, 200);
    }

    public function except(ExceptionSessionRequest $request, $id)
    {
        $session = Session::findOrFail($id);
        $session->exceptions()->save(new ExceptionSession(['date' => Carbon::parse($request->validated('date'))]));
        return response()->json($session, 200);
    }

    public function delete($id)
    {
        $session = Session::findOrFail($id);

        $session->delete();

        return response()->json(200);
    }

    public function update(UpdateSessionRequest $request, $id)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated, $id) {
            $session = Session::with(['group' => fn ($q) => $q->withoutGlobalScope('tenant')])->findOrFail($id);
            $schoolId = $session->group?->school_id ?? app(TenantContext::class)->schoolId();

            if (! empty($validated['room_department_id']) && $schoolId) {
                $roomDeptExists = Department::query()
                    ->where('id', $validated['room_department_id'])
                    ->where('school_id', $schoolId)
                    ->exists();
                if (! $roomDeptExists) {
                    return response()->json([
                        'message' => 'The selected room department does not belong to this school.',
                    ], 422);
                }
            }

            $startsAt = Carbon::parse($validated['starts_at']);
            $endsAt = Carbon::parse($validated['ends_at']);

            if ($schoolId && ! empty($validated['classroom'])) {
                $conflict = app(ClassroomConflictService::class)->findConflict(
                    (string) $schoolId,
                    (string) $validated['classroom'],
                    $startsAt,
                    $endsAt,
                    (string) ($session->repeating ?: 'once'),
                    $session->id
                );
                if ($conflict) {
                    return response()->json([
                        'message' => 'Classroom is already booked at this time in another group or department.',
                        'conflict' => $conflict,
                    ], 409);
                }
            }

            if (! empty($validated['classroom'])) {
                Room::updateOrCreate(['name' => $validated['classroom']]);
            }
            $session->update([
                'classroom' => $validated['classroom'] ?? null,
                'starts_at' => $startsAt,
                'ends_at' => $endsAt,
                'session_category' => $validated['session_category'] ?? ($session->session_category ?: 'paid'),
                'original_date' => array_key_exists('original_date', $validated)
                    ? (! empty($validated['original_date']) ? Carbon::parse($validated['original_date'])->toDateString() : null)
                    : $session->original_date,
                'room_department_id' => $validated['room_department_id'] ?? $session->room_department_id,
                'notes' => array_key_exists('notes', $validated) ? $validated['notes'] : $session->notes,
            ]);
            $session->save();

            return response()->json($session, 200);
        });
    }

    public function all_details()
    {
        $sessions = Session::with(["exceptions", "group.teacher.user", "group.level"])
            ->whereHas('group')
            ->get();
        return response()->json($sessions, 200);
    }
}
