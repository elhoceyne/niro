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

    private function computeLayoutStats(array $validated): array
    {
        $layout = $validated['layout_json'] ?? null;
        $capacity = isset($validated['capacity']) ? (int) $validated['capacity'] : null;
        $nbRows = isset($validated['nb_rows']) ? (int) $validated['nb_rows'] : null;
        $nbCols = isset($validated['nb_columns']) ? (int) $validated['nb_columns'] : null;

        if (is_array($layout) && ! empty($layout['levels']) && is_array($layout['levels'])) {
            $computedSeats = 0;
            $maxRows = 0;
            $maxCols = 0;

            foreach ($layout['levels'] as $level) {
                $blocks = is_array($level['blocks'] ?? null) ? $level['blocks'] : [];
                foreach ($blocks as $block) {
                    $rows = max(1, (int) ($block['rows'] ?? 1));
                    $cols = max(1, (int) ($block['cols'] ?? 1));
                    $disabled = is_array($block['disabledSeats'] ?? null) ? count($block['disabledSeats']) : 0;
                    $computedSeats += max(0, ($rows * $cols) - $disabled);
                    $maxRows = max($maxRows, $rows);
                    $maxCols += $cols;
                }
            }

            if ($computedSeats > 0) {
                $capacity = $computedSeats;
            }
            $nbRows = $nbRows ?: max(1, $maxRows);
            $nbCols = $nbCols ?: max(1, $maxCols);
        }

        $nbRows = $nbRows ?: 10;
        $nbCols = $nbCols ?: 12;
        $capacity = $capacity ?: ($nbRows * $nbCols);

        return [
            'capacity' => $capacity,
            'nb_rows' => $nbRows,
            'nb_columns' => $nbCols,
        ];
    }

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
            ['id', 'name', 'venue_type', 'location', 'capacity', 'nb_columns', 'nb_rows', 'created_at', 'updated_at']
        );
        $perPage = $request->query('perPage', 10);
        $search = $request->query('search', '');

        $amphisQuery = Amphi::with(['sections'])->when($search, function ($query) use ($search) {
            return $query->where(function ($subQuery) use ($search) {
                $subQuery->where('name', 'like', "%$search%")
                    ->orWhere('location', 'like', "%$search%")
                    ->orWhere('venue_type', 'like', "%$search%");
            });
        });

        return $amphisQuery->orderBy($sortBy, $sortDirection)->paginate($perPage);
    }

    public function show($id)
    {
        $amphi = Amphi::with(['sections'])->findOrFail($id);

        return response()->json(['data' => $amphi], 200);
    }

    public function store(StoreAmphiRequest $request)
    {
        $validated = $request->validated();
        $stats = $this->computeLayoutStats($validated);

        return DB::transaction(function () use ($validated, $stats) {
            $payload = collect($validated)->except('sections')->toArray();
            $payload['venue_type'] = $payload['venue_type'] ?? 'amphitheater';
            $payload['capacity'] = $stats['capacity'];
            $payload['nb_rows'] = $stats['nb_rows'];
            $payload['nb_columns'] = $stats['nb_columns'];

            $amphi = Amphi::create($payload);

            $sectionsData = $validated['sections'] ?? [];
            $sections = [];
            foreach ($sectionsData as $sectionData) {
                $sections[] = new Section($sectionData);
            }

            if (! empty($sections)) {
                $amphi->sections()->saveMany($sections);
            }

            return response()->json(['data' => $amphi->load('sections')], 201);
        });
    }

    public function update(UpdateAmphiRequest $request, $id)
    {
        $amphi = Amphi::findOrFail($id);
        $validated = $request->validated();
        $stats = $this->computeLayoutStats($validated);

        return DB::transaction(function () use ($validated, $amphi, $stats) {
            $payload = collect($validated)->except('sections')->toArray();
            $payload['venue_type'] = $payload['venue_type'] ?? $amphi->venue_type ?? 'amphitheater';
            $payload['capacity'] = $stats['capacity'];
            $payload['nb_rows'] = $stats['nb_rows'];
            $payload['nb_columns'] = $stats['nb_columns'];

            $amphi->fill($payload);
            $amphi->save();

            if (array_key_exists('sections', $validated)) {
                $sectionsData = $validated['sections'] ?? [];
                $keepIds = [];

                foreach ($sectionsData as $sectionData) {
                    if (! empty($sectionData['id'])) {
                        $section = Section::where('amphi_id', $amphi->id)->find($sectionData['id']);
                        if ($section) {
                            $section->update(collect($sectionData)->except('id')->toArray());
                            $keepIds[] = $section->id;
                            continue;
                        }
                    }
                    $created = $amphi->sections()->create(collect($sectionData)->except('id')->toArray());
                    $keepIds[] = $created->id;
                }

                Section::where('amphi_id', $amphi->id)
                    ->when(! empty($keepIds), fn ($q) => $q->whereNotIn('id', $keepIds))
                    ->delete();
            }

            return response()->json(['data' => $amphi->load('sections')], 200);
        });
    }

    public function destroy($id)
    {
        $amphi = Amphi::findOrFail($id);

        if ($amphi->dawarat()->exists()) {
            return response()->json([
                'message' => 'Cannot delete an amphitheater that is assigned to existing workshops.',
            ], 422);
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
