<?php

namespace App\Http\Controllers\Concerns;

use Illuminate\Http\Request;

trait ValidatesSorting
{
    /**
     * Whitelist sortBy and sortDirection query parameters to prevent SQL injection.
     *
     * @param  array<int, string>  $allowedColumns
     * @return array{0: string, 1: string}
     */
    protected function validatedSorting(
        Request $request,
        array $allowedColumns,
        string $defaultColumn = 'created_at',
        string $defaultDirection = 'desc'
    ): array {
        $sortBy = (string) $request->query('sortBy', $defaultColumn);
        if (!in_array($sortBy, $allowedColumns, true)) {
            $sortBy = $defaultColumn;
        }

        $direction = strtolower((string) $request->query('sortDirection', $defaultDirection));
        if (!in_array($direction, ['asc', 'desc'], true)) {
            $direction = $defaultDirection;
        }

        return [$sortBy, $direction];
    }
}
