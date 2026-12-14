<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Controller;
use App\Http\Requests\School\ExceptionSessionRequest;
use App\Http\Requests\School\UpdateSessionRequest;
use App\Models\ExceptionSession;
use App\Models\Room;
use App\Models\Session;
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
            $session = Session::findOrFail($id);
            if (!empty($validated['classroom'])) {
                Room::updateOrCreate(['name' => $validated['classroom']]);
            }
            $session->update([
                'classroom' => $validated['classroom'] ?? null,
                'starts_at' => Carbon::parse($validated['starts_at']),
                'ends_at' => Carbon::parse($validated['ends_at']),
            ]);
            $session->save();

            return response()->json(200);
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
