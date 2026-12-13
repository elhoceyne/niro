<?php

namespace App\Http\Controllers\Api\Archive;

use App\Http\Controllers\Controller;
use App\Http\Requests\Archive\AddMarkRequest;
use App\Http\Requests\Archive\StoreMarkSheetRequest;
use App\Http\Requests\Archive\UpdateMarkRequest;
use App\Http\Requests\Archive\UpdateMarkSheetRequest;
use App\Models\Mark;
use App\Models\MarkSheet;

class MarkSheetController extends Controller
{
    public function show($id)
    {
        return MarkSheet::with(['marks', 'level', 'student'])->findOrFail($id);
    }

    public function create(StoreMarkSheetRequest $request)
    {
        $validated = $request->validated();

        MarkSheet::create([
            'year' => $validated['year'],
            'season' => $validated['season'],
            'mark' => $validated['mark'],
            'notes' => $validated['notes'] ?? null,
            'level_id' => $validated['level_id'],
            'student_id' => $validated['student_id'],
        ]);
    }

    public function update(UpdateMarkSheetRequest $request, $id)
    {
        $validated = $request->validated();

        $mark_sheet = MarkSheet::findOrFail($id);
        $mark_sheet->update([
            'year' => $validated['year'],
            'season' => $validated['season'],
            'mark' => $validated['mark'],
            'notes' => $validated['notes'] ?? null,
            'level_id' => $validated['level_id'],
            'student_id' => $validated['student_id'],
        ]);
    }

    public function delete($id)
    {
        $mark_sheet = MarkSheet::findOrFail($id);
        $mark_sheet->delete();
    }

    public function add_mark(AddMarkRequest $request, $id = null)
    {
        $validated = $request->validated();
        $markSheetId = $id ?? ($validated['mark_sheet_id'] ?? null);
        $mark_sheet = MarkSheet::findOrFail($markSheetId);

        $mark_sheet->marks()->save(new Mark([
            'module' => $validated['module'],
            'coefficient' => $validated['coefficient'],
            'mark' => $validated['mark'],
            'notes' => $validated['notes'] ?? null,
        ]));
    }

    public function update_mark(UpdateMarkRequest $request, $id)
    {
        $validated = $request->validated();

        $mark = Mark::findOrFail($id);
        $mark->update([
            'module' => $validated['module'],
            'coefficient' => $validated['coefficient'],
            'mark' => $validated['mark'],
            'notes' => $validated['notes'] ?? null,
        ]);
    }

    public function delete_mark($id)
    {
        $mark = Mark::findOrFail($id);
        $mark->delete();
    }
}
