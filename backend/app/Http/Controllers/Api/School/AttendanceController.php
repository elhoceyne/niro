<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Controller;
use App\Http\Requests\School\CreatePresenceRequest;
use App\Http\Requests\School\MarkPresenceRequest;
use App\Http\Requests\School\RemovePresenceRequest;
use App\Models\Checkout;
use App\Models\Group;
use App\Models\Notification;
use App\Models\Presence;
use App\Models\Session;
use App\Models\Student;
use App\Models\Transaction;
use App\Services\TenantContext;
use App\Services\TransactionLedgerService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AttendanceController extends Controller
{
    public function __construct(
        protected TransactionLedgerService $ledger
    ) {
    }

    public function sessions(Request $request)
    {
        $request->validate([
            'starts_at' => ['required', 'date'],
            'ends_at' => ['required', 'date', 'after_or_equal:starts_at'],
        ]);
        $sessions = Session::with(['exceptions', 'group.teacher.user'])
            ->whereHas('group')
            ->get();

        $finalSessions = [];
        $start = Carbon::parse($request->starts_at);
        $end = Carbon::parse($request->ends_at);
        foreach ($sessions as $session) {
            $finalSessions = array_merge($finalSessions, $this->checkDate($session, $start, $end));
        }
        usort($finalSessions, function ($a, $b) {
            return strtotime($a['starts_at']) - strtotime($b['starts_at']);
        });

        return response()->json($finalSessions, 200);
    }

    public function checkDate($session, $start, $end)
    {
        $sessionStart = Carbon::parse($session->starts_at);

        $repeating = $session->repeating;

        if ($start->greaterThan($end) || $sessionStart->greaterThan($end)) {
            return [];
        }

        $temp = [];
        if ($repeating == 'once' && $sessionStart->betweenIncluded($start, $end)) {
            $temp[] = $session;
        } elseif (in_array($repeating, ['daily', 'weekly', 'monthly'], true)) {
            $firstSessionDate = $sessionStart->copy();

            while ($firstSessionDate->lessThan($start)) {
                if ($repeating == 'daily') {
                    $firstSessionDate->addDay();
                } elseif ($repeating == 'weekly') {
                    $firstSessionDate->addWeek();
                } else {
                    $firstSessionDate->addMonth();
                }
            }

            $duration = Carbon::parse($session->ends_at)->diffInMilliseconds(Carbon::parse($session->starts_at), true);

            while ($firstSessionDate->lessThanOrEqualTo($end)) {
                $sessionCopy = clone $session;
                $sessionCopy['starts_at'] = $firstSessionDate->format('Y-m-d H:i');
                $sessionCopy['ends_at'] = Carbon::parse($sessionCopy['starts_at'])->addMilliseconds($duration)->format('Y-m-d H:i');
                $b = false;
                foreach ($session->exceptions as $exception) {
                    if ($firstSessionDate->EqualTo($exception->date)) {
                        $b = true;
                    }
                }
                if (! $b) {
                    $temp[] = $sessionCopy;
                }

                if ($repeating == 'daily') {
                    $firstSessionDate->addDay();
                } elseif ($repeating == 'weekly') {
                    $firstSessionDate->addWeek();
                } else {
                    $firstSessionDate->addMonth();
                }
            }
        }

        return $temp;
    }

    public function mark_presence(MarkPresenceRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated) {
            $presence = Presence::with('group')->findOrFail($validated['presence']);
            if ($presence) {
                $pivotData = ['status' => 'present'];
                if (! empty($validated['attendance_mode'])) {
                    $pivotData['attendance_mode'] = $validated['attendance_mode'];
                }
                if (! empty($validated['source_group_id'])) {
                    $pivotData['source_group_id'] = $validated['source_group_id'];
                }
                if (! empty($validated['notes'])) {
                    $pivotData['notes'] = $validated['notes'];
                }
                $presence->students()->syncWithoutDetaching([$validated['student'] => $pivotData]);
            }

            $student = Student::with(['groups', 'user', 'supervisor.user'])->find($validated['student']);
            if ($presence && $student && ($validated['attendance_mode'] ?? '') === 'makeup_absence' && ! empty($validated['source_group_id'])) {
                $missedRow = DB::table('presence_student')
                    ->join('presences', 'presences.id', '=', 'presence_student.presence_id')
                    ->where('presence_student.student_id', $student->id)
                    ->where('presences.group_id', $validated['source_group_id'])
                    ->where('presence_student.status', 'absent')
                    ->orderByDesc('presences.starts_at')
                    ->select('presence_student.id', 'presence_student.notes')
                    ->first();
                if ($missedRow) {
                    $noteText = trim(($missedRow->notes ? $missedRow->notes . ' | ' : '') . 'Makeup attended in ' . ($presence->group?->name ?: 'another group'));
                    DB::table('presence_student')->where('id', $missedRow->id)->update(['notes' => $noteText]);
                }
            }
            $autoSettlement = null;

            if ($student) {
                $schoolId = $presence->group?->school_id
                    ?? app(TenantContext::class)->schoolId()
                    ?? $student->user?->school_id;

                if ($student->user) {
                    $wallet = $this->ledger->schoolWalletForUser($student->user, $schoolId);
                    if ($wallet->auto_checkout && (int) $wallet->balance > 0) {
                        $autoSettlement = $this->ledger->autoSettlePendingCheckouts(
                            $student,
                            $schoolId,
                            auth('api')->user()
                        );
                        $student->load('groups');
                    }
                }

                foreach ($student->groups as $group) {
                    if ($group->pivot->debt > 0) {
                        return response()->json([
                            'message' => 'this student :' . $student->user->lastname . ' has debt',
                            'auto_settlement' => $autoSettlement,
                        ], 200);
                    }
                }
            }

            $group = $presence->group;
            $status = $student->presences()
                ->orderBy('created_at', 'desc')
                ->take(2)
                ->get()
                ->filter(function ($presence) use ($group) {
                    return $presence->pivot->status === 'absent' && $presence->group_id === $group->id;
                })
                ->count() !== 2;
            if (! $status) {
                return response()->json([
                    'message' => 'this student :' . $student->user->lastname . ' has too many absence',
                    'auto_settlement' => $autoSettlement,
                ], 200);
            }

            return response()->json([
                'status' => 'ok',
                'auto_settlement' => $autoSettlement,
            ], 200);
        });
    }

    public function remove_presence(RemovePresenceRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated) {
            $presence = Presence::findOrFail($validated['presence']);

            if ($presence) {
                $presence->students()->syncWithoutDetaching([$validated['student'] => ['status' => 'absent']]);
            }

            return response()->json([], 200);
        });
    }

    public function presences()
    {
        $presences = Presence::whereHas('group')->get();

        return DB::transaction(function () use ($presences) {
            foreach ($presences as $presence) {
                if ($presence->status != 'canceled' && $presence->status != 'ended') {
                    if ($presence->starts_at <= Carbon::now() && Carbon::now() <= $presence->ends_at) {
                        $presence->update(['status' => 'started']);
                    } elseif (Carbon::now() > $presence->ends_at) {
                        $presence->update(['status' => 'ended']);

                        $group = Group::find($presence->group_id);
                        if (! $group) {
                            continue;
                        }
                        $category = (string) ($presence->session_category ?: 'paid');
                        $consumesPaidSession = $presence->type !== 'free'
                            && in_array($category, ['paid', 'early_reschedule'], true);
                        if ($consumesPaidSession) {
                            $group->update([
                                'current_nb_session' => $group->current_nb_session + 1,
                            ]);
                        }

                        foreach ($group->students as $student) {
                            $status = $student->presences()
                                ->orderBy('created_at', 'desc')
                                ->take(2)
                                ->get()
                                ->filter(function ($presence) use ($group) {
                                    return $presence->pivot->status === 'absent' && $presence->group_id === $group->id;
                                })
                                ->count() !== 2;

                            if ($student->pivot->status === 'active' && $status) {
                                if ($consumesPaidSession) {
                                    $group->students()->updateExistingPivot($student->id, [
                                        'nb_session' => $student->pivot->nb_session - 1,
                                    ]);
                                }

                                if ($group->current_nb_session > $group->nb_session) {
                                    $group->update([
                                        'current_nb_session' => $group->type === 'revision' || $group->type === 'dawarat' ? $group->current_nb_session : 1,
                                        'current_month' => $group->type === 'revision' || $group->type === 'dawarat' ? $group->current_month : $group->current_month + 1,
                                    ]);
                                    if ($group->type !== 'revision' && $group->type !== 'dawarat') {
                                        $nbSessions = max(1, (int) ($group->nb_session ?? 1));
                                        $currentSession = max(1, (int) ($group->current_nb_session ?? 1));
                                        $rest_session = max(0, $nbSessions - $currentSession + 1);
                                        $netPrice = (float) ($group->price_per_month ?? 0) - (float) ($group->discount ?? 0);
                                        $perSessionPrice = $netPrice / $nbSessions;
                                        $checkout = Checkout::create([
                                            'paid_price' => 0,
                                            'price' => $perSessionPrice * $rest_session,
                                            'month' => $group->current_month,
                                            'discount' => $student->pivot->discount,
                                            'teacher_percentage' => $group->percentage,
                                            'teacher_cut_type' => $group->teacher_cut_type ?? 'percentage',
                                            'teacher_fixed_cut' => $group->teacher_fixed_cut,
                                            'nb_session' => $rest_session,
                                            'status' => 'pending',
                                            'school_id' => $group->school_id,
                                            'student_id' => $student->id,
                                            'group_id' => $group->id,
                                        ]);

                                        $student->loadMissing('user');
                                        if ($student->pivot->nb_paid_session >= $rest_session) {
                                            $checkout->paid_price += $rest_session * $perSessionPrice;
                                            $checkout->status = 'paid';
                                            $group->students()->updateExistingPivot($student->id, [
                                                'nb_session' => $student->pivot->nb_session - 1,
                                            ]);
                                            $checkout->save();
                                        } elseif ($student->pivot->nb_paid_session > 0) {
                                            $currentDebt = $student->groups()->where('group_id', $group->id)->first()?->pivot?->debt ?? 0;
                                            $student->groups()->updateExistingPivot($group->id, [
                                                'debt' => $currentDebt + ($rest_session - $student->pivot->nb_paid_session) * $perSessionPrice,
                                            ]);

                                            $checkout->paid_price += $student->pivot->nb_paid_session * $perSessionPrice;
                                            $checkout->status = 'paying';
                                            $checkout->save();
                                        } else {
                                            $currentDebt = $student->groups()->where('group_id', $group->id)->first()?->pivot?->debt ?? 0;
                                            $student->groups()->updateExistingPivot($group->id, [
                                                'debt' => $currentDebt + max(0, (float) $checkout->price - (float) $checkout->discount),
                                            ]);
                                            $checkout->save();

                                            if ($student->user) {
                                                $wallet = $this->ledger->schoolWalletForUser($student->user, $group->school_id);
                                                if ($wallet->auto_checkout && (int) $wallet->balance > 0) {
                                                    $this->ledger->autoSettlePendingCheckouts(
                                                        $student,
                                                        $group->school_id,
                                                        auth('api')->user()
                                                    );
                                                }
                                            }
                                        }
                                    }
                                }
                            } elseif (! $status) {
                                $student->loadMissing(['user', 'supervisor.user']);
                                if ($student->user) {
                                    Notification::create([
                                        'user_id' => $student->user->id,
                                        'title' => '2 Consecutive Absences Alert',
                                        'content' => trim(($group->name ?: 'Group') . ' — 2 consecutive absences recorded. Subscription remains active pending staff review.'),
                                        'type' => 'absence_alert',
                                        'displayed' => false,
                                    ]);
                                }
                                if ($student->supervisor?->user) {
                                    Notification::create([
                                        'user_id' => $student->supervisor->user->id,
                                        'title' => 'Child Absence Alert',
                                        'content' => trim(($student->user?->firstname ?? 'Student') . ' has 2 consecutive absences in ' . ($group->name ?: 'Group')),
                                        'type' => 'absence_alert',
                                        'displayed' => false,
                                    ]);
                                }
                            }
                        }
                    }
                }
            }

            return response()->json(200);
        });
    }

    public function cancel_session($presence_id)
    {
        return DB::transaction(function () use ($presence_id) {
            $presence = Presence::findOrFail($presence_id);

            if ($presence->status != 'ended') {
                $presence->students()->detach();
                $presence->delete();
            }

            return response()->json(200);
        });
    }

    public function presence_sheets(Request $request)
    {
        $request->validate([
            'ids' => ['nullable'],
            'search' => ['nullable'],
        ]);

        return DB::transaction(function () use ($request) {
            if ($request->ids) {
                $presence_sheets = Presence::with(['group.teacher.user', 'students.user'])
                    ->whereIn('id', $request->ids)
                    ->when(filled($request->search), function ($query) use ($request) {
                        $query->whereHas('students.user', function ($userQuery) use ($request) {
                            $userQuery->where('firstname', 'like', '%' . $request->search . '%')
                                ->orWhere('lastname', 'like', '%' . $request->search . '%');
                        });
                    })
                    ->get();
                $presence_sheets = $presence_sheets->map(function ($presence) {
                    $presentCount = $presence->students->filter(function ($student) {
                        return $student->pivot->status === 'present';
                    })->count();

                    $presence->present_count = $presentCount;

                    return $presence;
                });
            } else {
                $presence_sheets = [];
            }

            return response()->json($presence_sheets, 200);
        });
    }

    public function create_presence(CreatePresenceRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated) {
            $group_id = $validated['group_id'];
            $session_id = $validated['session_id'];
            $session = Session::findOrFail($session_id);
            $starts_at = Carbon::parse($validated['starts_at']);
            $ends_at = Carbon::parse($validated['ends_at']);
            $group = Group::findOrFail($group_id);
            $presence = Presence::where('starts_at', $starts_at)
                ->where('ends_at', $ends_at)
                ->where('group_id', $group_id)
                ->first();

            if (! $presence) {
                $presence = Presence::create([
                    'group_id' => $group_id,
                    'session_id' => $session_id,
                    'starts_at' => $starts_at,
                    'ends_at' => $ends_at,
                    'month' => $group->current_month,
                    'session_number' => $group->current_nb_session,
                    'type' => $group->type === 'revision' || $group->type === 'dawarat' ? $group->type : 'normal',
                    'session_category' => $session->session_category ?: 'paid',
                    'original_date' => $session->original_date,
                    'notes' => $session->notes,
                    'status' => $session->status,
                ]);
            }

            foreach ($group->students as $student) {
                if ($student->pivot->status === 'active') {
                    $studentGroup = $student->groups()->where('group_id', $group_id)->first();
                    $type = $studentGroup->pivot->status === 'active' ? ($presence->type === 'free' ? 'free' : ($studentGroup->pivot->debt > 0 ? 'in debt' : 'normal')) : 'stopped';
                    if (! $student->presences()->wherePivot('presence_id', $presence->id)->exists()) {
                        $student->presences()->syncWithoutDetaching([$presence->id => ['status' => 'absent', 'type' => $type]]);
                    }
                }
            }

            $presence->load('group.teacher.user', 'students.user');

            return response()->json($presence, 200);
        });
    }
}
