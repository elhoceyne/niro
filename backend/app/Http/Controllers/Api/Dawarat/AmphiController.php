<?php

namespace App\Http\Controllers\Api\Dawarat;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dawarat\StoreAmphiRequest;
use App\Http\Requests\Dawarat\UpdateAmphiRequest;
use App\Models\Amphi;
use App\Models\Section;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AmphiController extends Controller
{
    use ValidatesSorting;

    public function index(Request $request)
    {
        $request->validate([
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string'],
            'perPage' => ['nullable', 'integer', 'min:1'],
            'search' => ['nullable', 'string'],
        ]);

        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['id', 'name', 'location', 'capacity', 'nb_columns', 'nb_rows', 'created_at', 'updated_at']
        );
        $perPage = $request->query('perPage', 10);
        $search = $request->query('search', '');

        $amphisQuery = Amphi::with(['sections'])->when($search, function ($query) use ($search) {
            return $query->where(function ($subQuery) use ($search) {
                $subQuery->where('name', 'like', "%$search%")
                    ->orWhere('location', 'like', "%$search%");
            });
        });

        $amphis = $amphisQuery->orderBy($sortBy, $sortDirection)
            ->paginate($perPage);

        return $amphis;
    }

    public function show($id)
    {
        $amphi = Amphi::with(['sections'])->findOrFail($id);

        if (!$amphi) {
            return response()->json(['message' => 'Amphi not found'], 404);
        }

        return response()->json(['data' => $amphi], 200);
    }

    public function store(StoreAmphiRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($validated) {
            // Create the Amphi
            $amphi = Amphi::create(collect($validated)->except('sections')->toArray());

            // Create the associated Sections
            $sectionsData = $validated['sections'] ?? [];
            $sections = [];

            foreach ($sectionsData as $sectionData) {
                $sections[] = new Section($sectionData);
            }

            if (!empty($sections)) {
                $amphi->sections()->saveMany($sections);
            }

            return response()->json(['data' => $amphi->load('sections')], 201);
        });
    }

    public function update(UpdateAmphiRequest $request, $id)
    {
        $amphi = Amphi::findOrFail($id);

        if (!$amphi) {
            return response()->json(['message' => 'Amphi not found'], 404);
        }

        $validated = $request->validated();

        return DB::transaction(function () use ($validated, $amphi) {
            $amphi->fill(collect($validated)->except('sections')->toArray());
            $amphi->save();

            $sectionsData = $validated['sections'] ?? [];

            foreach ($sectionsData as $sectionData) {
                if (!empty($sectionData['id'])) {
                    $section = Section::where('amphi_id', $amphi->id)->find($sectionData['id']);
                    if ($section) {
                        $section->update(collect($sectionData)->except('id')->toArray());
                    }
                } else {
                    $amphi->sections()->create($sectionData);
                }
            }

            return response()->json(['data' => $amphi->load('sections')], 200);
        });
    }

    public function destroy($id)
    {
        $amphi = Amphi::findOrFail($id);

        if (!$amphi) {
            return response()->json(['message' => 'Amphi not found'], 404);
        }

        return DB::transaction(function () use ($amphi) {
            $amphi->sections()->delete();
            $deleted = $amphi->delete();

            if ($deleted) {
                return response()->json(['message' => 'Amphi deleted successfully'], 204);
            }

            return response()->json(['message' => 'Failed to delete Amphi'], 400);
        });
    }

    public function delete($id)
    {
        return $this->destroy($id);
    }
}
