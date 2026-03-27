<?php

namespace App\Http\Controllers\Api\Dawarat;

use App\Http\Controllers\Controller;

use App\Models\Checkout;
use App\Models\ExceptionSession;
use App\Models\Group;
use App\Models\Presence;
use App\Models\Session;
use App\Models\Student;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use App\Models\User;

use Illuminate\Support\Facades\DB;

class PresenceController extends Controller
{
    public function sessions(Request $request)
    {
        $sessions = Session::with(['exceptions', 'group.teacher.user'])->get();

        $finalSessions = [];
        $start = Carbon::parse($request->starts_at);
        $end = Carbon::parse($request->ends_at);
        foreach ($sessions as $session) {
            # code...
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
        } elseif ($repeating == "weekly" || $repeating == "monthly") {
            $firstSessionDate = $sessionStart->copy();

            while ($firstSessionDate->lessThan($start)) {
                if ($repeating == "weekly") {
                    $firstSessionDate->addWeek();
                } else {
                    $firstSessionDate->addMonth();
                }
            }

            while ($firstSessionDate->lessThanOrEqualTo($end)) {
                $sessionCopy = $session;
                $duration = Carbon::parse($sessionCopy['ends_at'])->diffInMilliseconds(Carbon::parse($sessionCopy['starts_at']));
                $sessionCopy['starts_at'] = $firstSessionDate->format("Y-m-d H:i");
                $sessionCopy['ends_at'] = Carbon::parse($sessionCopy['starts_at'])->addMilliseconds($duration)->format("Y-m-d H:i");
                $b = false;
                foreach ($session->exceptions as $exception) {
                    # code...
                    if ($firstSessionDate->EqualTo($exception->date)) {
                        $b = true;
                    }
                }
                if (!$b) {
                    $temp[] = $sessionCopy;
                }

                if ($repeating == "weekly") {
                    $firstSessionDate->addWeek();
                } else {
                    $firstSessionDate->addMonth();
                }
            }
        }



        return $temp;
    }

    public function mark_presence(Request $request)
    {
        $request->validate([
            'presence' => ['required'],
            'student' => ['required'],
        ]);


        return DB::transaction(function () use ($request) {
            $presence = Presence::findOrFail($request->presence);
            if ($presence) {
                $presence->students()->syncWithoutDetaching([$request->student => ['status' => 'present']]);
            }

            $student = Student::with('tickets')->find($request->student);
            foreach ($student->tickets as $ticket) {
                if ($ticket->status === 'pending') {
                    return response()->json(['message' => 'this student :' . $student->user->lastname . " " . $student->user->firstname . ' has unpaid tickets'], 200);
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
                return response()->json(['message' => 'this student :' . $student->user->lastname . " " . $student->user->firstname . ' has too many absence'], 200);
            }

            return response()->json(200);
        });
    }
    public function remove_presence(Request $request)
    {
        $request->validate([
            'presence' => ['required'],
            'student' => ['required'],
        ]);
        return DB::transaction(function () use ($request) {
            $presence = Presence::findOrFail($request->presence);

            if ($presence) {
                $presence->students()->syncWithoutDetaching([$request->student => ['status' => 'absent']]);
            }


            return response()->json([], 200);
        });
    }

    public function cancel_session($presence_id)
    {
        return DB::transaction(function () use ($presence_id) {

            $presence = Presence::findOrFAil($presence_id);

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

                    $presence->present_count = $presentCount; // Add count to the presence object

                    return $presence;
                });
            } else {
                $presence_sheets = [];
            }

            return response()->json($presence_sheets, 200);
        });
    }

    public function create_presence(Request $request)
    {
        $request->validate([
            'group_id' => ['required'],
            'session_id' => ['required'],
            'starts_at' => ['required'],
            'ends_at' => ['required'],
        ]);
        return DB::transaction(function () use ($request) {
            $group_id = $request->group_id;
            $session_id = $request->session_id;
            $session = Session::findOrFail($session_id);
            $starts_at = Carbon::parse($request->starts_at);
            $ends_at = Carbon::parse($request->ends_at);
            $group = Group::find($group_id);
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
                    'type' => $group->type === "revision" || $group->type === "dawarat" ? $group->type  : 'normal',
                    'status' => $session->status,
                ]);
            }

            foreach ($group->tickets as $ticket) {
                $student = $ticket->student;
                $group = $student->groups()->where('group_id', $group_id)->first();
                $type =  $ticket->status !== "canceled"  ? ($presence->type === "free" ? "free" : ($ticket->status === 'pending' ? 'in debt' : 'normal')) : "stopped";
                if (!$student->presences()->wherePivot('presence_id', $presence->id)->exists()) {
                    $student->presences()->attach($presence->id, ['status' => 'absent', 'type' => $type]);
                }
            }

            $presence->load('group.teacher.user', 'students.user');

            return response()->json($presence, 200);
        });
    }
}
