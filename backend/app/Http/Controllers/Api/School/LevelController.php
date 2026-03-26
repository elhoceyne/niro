<?php

namespace App\Http\Controllers\Api\School;

use App\Http\Controllers\Controller;
use App\Models\Level;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\DB;

class LevelController extends Controller
{

    public function index(Request $request)
    {
        $request->validate([
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'perPage' => ['nullable', 'integer'],
            'search' => ['nullable', 'string'],
        ]);
        $sortBy = $request->query('sortBy', 'created_at');
        $sortDirection = $request->query('sortDirection', 'desc');
        $perPage = $request->query('perPage', 10);
        $search = $request->query('search', '');

        $levelsQuery = Level::when($search, function ($query) use ($search) {
            // Split the search string by the "|" character into an array of terms
            $searchTerms = explode('|', $search);

            // Iterate over each search term and apply the conditions
            return $query->where(function ($subQuery) use ($searchTerms) {
                foreach ($searchTerms as $term) {
                    $subQuery->orWhere('education', 'like', "%$term%")
                        ->orWhere('specialty', 'like', "%$term%")
                        ->orWhere('year', 'like', "%$term%");
                }
            });
        });

        $levels = $levelsQuery->orderBy($sortBy, $sortDirection)
            ->paginate($perPage);

        return $levels;
    }
    public function show($id)
    {
        $level = Level::with(['groups'])->findOrFail($id);

        return response()->json($level, 200);
    }

    public function create(Request $request)
    {
        $request->validate([
            'education' => ['required', 'string'],
            'specialty' => ['nullable', 'string'],
            'year' => ['required', 'integer'],
            Rule::unique('levels')->where(function ($query) use ($request) {
                return $query->where('education', $request->education)
                    ->where('year', $request->year)
                    ->where('specialty', $request->specialty);
            }),
        ]);

        return DB::transaction(function () use ($request) {
            $level = Level::create([
                'education' => $request->education,
                'specialty' => $request->specialty,
                'year' => $request->year,
            ]);
            $level->save();

            return response()->json(200);
        });
    }

    public function delete($id)
    {
        return DB::transaction(function () use ($id) {
            $level = Level::findOrFail($id);

            $level->delete();

            return response()->json(200);
        });
    }

    public function update(Request $request, $id)
    {
        $request->validate([
            'education' => ['required', 'string'],
            'specialty' => ['nullable', 'string'],
            'year' => ['required', 'integer'],
            Rule::unique('levels')->where(function ($query) use ($request) {
                return $query->where('education', $request->education)
                    ->where('year', $request->year)
                    ->where('specialty', $request->specialty);
            }),
        ]);
        return DB::transaction(function () use ($request, $id) {
            $level = Level::updateOrCreate(
                ['id' => $id],
                [
                    'education' => $request->education,
                    'specialty' => $request->specialty,
                    'year' => $request->year,
                ]
            );

            $level->save();

            return response()->json(200);
        });
    }
}
