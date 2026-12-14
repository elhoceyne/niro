<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Controller;
use App\Http\Requests\School\CreatePresenceRequest;
use App\Http\Requests\School\MarkPresenceRequest;
use App\Http\Requests\School\RemovePresenceRequest;
use App\Models\Checkout;
use App\Models\Group;
use App\Models\Presence;
use App\Models\Session;
use App\Models\Student;
use App\Models\Transaction;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AttendanceController extends Controller
{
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
        if ($repeating == "once" && $sessionStart->betweenIncluded($start, $end)) {
            $temp[] = $session;
        } elseif (in_array($repeating, ['daily', 'weekly', 'monthly'], true)) {
            $firstSessionDate = $sessionStart->copy();

            while ($firstSessionDate->lessThan($start)) {
                if ($repeating == 'daily') {
                    $firstSessionDate->addDay();
                } elseif ($repeating == "weekly") {
                    $firstSessionDate->addWeek();
                } else {
                    $firstSessionDate->addMonth();
                }
            }

            $duration = Carbon::parse($session->ends_at)->diffInMilliseconds(Carbon::parse($session->starts_at), true);

            while ($firstSessionDate->lessThanOrEqualTo($end)) {
                $sessionCopy = clone $session;
                $sessionCopy['starts_at'] = $firstSessionDate->format("Y-m-d H:i");
                $sessionCopy['ends_at'] = Carbon::parse($sessionCopy['starts_at'])->addMilliseconds($duration)->format("Y-m-d H:i");
                $b = false;
                foreach ($session->exceptions as $exception) {
                    if ($firstSessionDate->EqualTo($exception->date)) {
                        $b = true;
                    }
                }
                if (!$b) {
                    $temp[] = $sessionCopy;
                }

                if ($repeating == 'daily') {
                    $firstSessionDate->addDay();
                } elseif ($repeating == "weekly") {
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
            $presence = Presence::findOrFail($validated['presence']);
            if ($presence) {
                $presence->students()->syncWithoutDetaching([$validated['student'] => ['status' => 'present']]);
            }

            $student = Student::with('groups')->find($validated['student']);
            foreach ($student->groups as $group) {
                if ($group->pivot->debt > 0) {
                    return response()->json(['message' => 'this student :' . $student->user->lastname . ' has debt'], 200);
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
            if (!$status) {
                return response()->json(['message' => 'this student :' . $student->user->lastname . ' has too many absence'], 200);
            }

            return response()->json(200);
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
        $presences = Presence::all();

        return DB::transaction(function () use ($presences) {
            foreach ($presences as $presence) {
                if ($presence->status != "canceled" && $presence->status != "ended") {
                    if ($presence->starts_at <= Carbon::now() && Carbon::now() <= $presence->ends_at) {
                        $presence->update(["status" => "started"]);
                    } elseif (Carbon::now() > $presence->ends_at) {
                        $presence->update(["status" => "ended"]);

                        $group = Group::find($presence->group_id);
                        if ($presence->type !== "free") {
                            $group->update([
                                "current_nb_session" => $group->current_nb_session + 1,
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

                            if ($student->pivot->status === "active" && $status) {
                                if ($presence->type !== "free") {
                                    $group->students()->updateExistingPivot($student->id, [
                                        "nb_session" => $student->pivot->nb_session - 1,
                                    ]);
                                }

                                if ($group->current_nb_session > $group->nb_session) {
                                    $group->update([
                                        "current_nb_session" => $group->type === "revision" || $group->type === "dawarat" ? $group->current_nb_session : 1,
                                        'current_month' => $group->type === "revision" || $group->type === "dawarat" ? $group->current_month : $group->current_month + 1,
                                    ]);
                                    if ($group->type !== 'revision' && $group->type !== "dawarat") {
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
                                            'nb_session' => $rest_session,
                                            'school_id' => $group->school_id,
                                        ]);

                                        $price = 0;
                                        $studentWallet = $student->user?->wallet()->firstOrCreate([], ['balance' => 0]);
                                        if ($student->pivot->nb_paid_session >= $rest_session) {
                                            $checkout->paid_price += $rest_session * $perSessionPrice;
                                            $checkout->status = "paid";
                                            $price = -$rest_session * $perSessionPrice;
                                            $group->students()->updateExistingPivot($student->id, [
                                                "nb_session" => $student->pivot->nb_session - 1,
                                            ]);
                                        } elseif ($student->pivot->nb_paid_session > 0) {
                                            $currentDebt = $student->groups()->where('group_id', $group->id)->first()?->pivot?->debt ?? 0;
                                            $student->groups()->updateExistingPivot($group->id, [
                                                'debt' => $currentDebt + ($rest_session - $student->pivot->nb_paid_session) * $perSessionPrice,
                                            ]);

                                            $checkout->paid_price += $student->pivot->nb_paid_session * $perSessionPrice;
                                            $price = -$rest_session * $perSessionPrice;
                                            $checkout->status = "paying";
                                        } else {
                                            $balance = $studentWallet?->balance ?? 0;

                                            if ($balance >= $checkout->price - $checkout->discount - $checkout->paid_price) {
                                                $checkout->paid_price += $checkout->price - $checkout->discount - $checkout->paid_price;
                                                $price = $checkout->price - $checkout->discount - $checkout->paid_price;
                                                $checkout->status = "paid";
                                                $group->students()->updateExistingPivot($student->id, [
                                                    "nb_session" => $student->pivot->nb_session - 1,
                                                ]);
                                            } elseif ($balance > 0) {
                                                $currentDebt = $student->groups()->where('group_id', $group->id)->first()?->pivot?->debt ?? 0;
                                                $student->groups()->updateExistingPivot($group->id, [
                                                    'debt' => $currentDebt + ($checkout->price - $checkout->discount - $balance)
                                                ]);
                                                $checkout->paid_price += $balance;
                                                $price = $balance;
                                                $checkout->status = "paying";
                                            } else {
                                                $currentDebt = $student->groups()->where('group_id', $group->id)->first()?->pivot?->debt ?? 0;
                                                $price = -$checkout->price + $checkout->discount;
                                                $student->groups()->updateExistingPivot($group->id, [
                                                    'debt' => $currentDebt + ($checkout->price - $checkout->discount)
                                                ]);
                                            }
                                        }
                                        $checkout->save();
                                        if ($price > 0) {
                                            $admin = User::where("role", "admin")->first();
                                            // Update teacher's wallet
                                            $amount = ($checkout->teacher_percentage * $price) / 100;
                                            $teacherUser = $group->teacher?->user;
                                            if ($teacherUser) {
                                                $teacherWallet = $teacherUser->wallet()->firstOrCreate([], ['balance' => 0]);
                                                $teacherWallet->balance += $amount;
                                                $teacherWallet->save();

                                                $teacherUser->transactions()->save(new Transaction([
                                                    "amount" => $amount,
                                                ]));
                                            }
                                            // Update admin's wallet
                                            $amount = ((100 - $checkout->teacher_percentage) * $price) / 100;
                                            if ($admin) {
                                                $adminWallet = $admin->wallet()->firstOrCreate([], ['balance' => 0]);
                                                $adminWallet->balance += $amount;
                                                $adminWallet->save();

                                                $admin->transactions()->save(new Transaction([
                                                    "amount" => $amount,
                                                ]));
                                            }
                                        }
                                        $amount = $price;
                                        $user = $student->user;
                                        if ($user) {
                                            $wallet = $studentWallet ?? $user->wallet()->firstOrCreate([], ['balance' => 0]);
                                            $wallet->balance += $amount;
                                            $wallet->save();

                                            $user->transactions()->save(new Transaction([
                                                "amount" => $amount,
                                            ]));
                                        }
                                        $student->checkouts()->save($checkout);
                                        $group->checkouts()->save($checkout);
                                    }
                                }
                            } else if (!$status) {
                                $student->groups()->updateExistingPivot($group->id, ['status' => 'stopped', 'last_session' => $group->current_nb_session, 'last_month' => $group->current_month]);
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

            if ($presence->status != "ended") {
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
                    ->where(function ($query) use ($request) {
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

            if (!$presence) {
                $presence = Presence::create([
                    'group_id' => $group_id,
                    'session_id' => $session_id,
                    'starts_at' => $starts_at,
                    'ends_at' => $ends_at,
                    'month' => $group->current_month,
                    'session_number' => $group->current_nb_session,
                    'type' => $group->type === "revision" || $group->type === "dawarat" ? $group->type : 'normal',
                    'status' => $session->status,
                ]);
            }

            foreach ($group->students as $student) {
                if ($student->pivot->status === "active") {
                    $studentGroup = $student->groups()->where('group_id', $group_id)->first();
                    $type = $studentGroup->pivot->status === "active" ? ($presence->type === "free" ? "free" : ($studentGroup->pivot->debt > 0 ? 'in debt' : 'normal')) : "stopped";
                    if (!$student->presences()->wherePivot('presence_id', $presence->id)->exists()) {
                        $student->presences()->syncWithoutDetaching([$presence->id => ['status' => 'absent', 'type' => $type]]);
                    }
                }
            }

            $presence->load('group.teacher.user', 'students.user');

            return response()->json($presence, 200);
        });
    }
}
