<?php

namespace App\Http\Controllers\Api\Library;

use App\Http\Controllers\Concerns\ValidatesSorting;
use App\Http\Controllers\Controller;
use App\Http\Requests\Library\StoreProductRequest;
use App\Http\Requests\Library\UpdateProductRequest;
use App\Models\File;
use App\Models\Product;
use App\Services\TenantContext;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class ProductController extends Controller
{
    use ValidatesSorting;

    public function index(Request $request)
    {
        $request->validate([
            'sortBy' => ['nullable', 'string'],
            'sortDirection' => ['nullable', 'string', 'in:asc,desc'],
            'perPage' => ['nullable', 'integer', 'min:1'],
            'search' => ['nullable', 'string'],
        ]);

        [$sortBy, $sortDirection] = $this->validatedSorting(
            $request,
            ['id', 'name', 'purchase_price', 'price', 'qte', 'description', 'level', 'tags', 'ownership_type', 'purchase_date', 'created_at', 'updated_at']
        );
        $perPage = $request->query('perPage', 10);
        $search = $request->query('search', '');

        $productsQuery = Product::query();
        if (! $request->user() && ! app(TenantContext::class)->hasSchool()) {
            $productsQuery->whereRaw('1 = 0');
        }

        $productsQuery->when($search, function ($query) use ($search) {
            return $query->where(function ($subQuery) use ($search) {
                $subQuery->where('name', 'like', "%$search%");
            });
        });

        $products = $productsQuery->with(['pictures', 'authorTeacher.user'])->orderBy($sortBy, $sortDirection)
            ->paginate($perPage);

        return $products;
    }

    public function create_product(StoreProductRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($request, $validated) {
            $ownership = $this->resolveOwnershipAttributes($validated);

            $product = Product::create(array_merge([
                'name' => $validated['name'],
                'price' => $validated['price'],
                'qte' => $validated['qte'],
                'description' => $validated['description'] ?? null,
                'purchase_date' => $validated['purchase_date'] ?? null,
                'purchase_price' => $validated['purchase_price'] ?? 0,
                'tags' => $validated['tags'] ?? null,
                'level' => $validated['level'] ?? '',
            ], $ownership));

            if ($request->hasFile('pictures')) {
                $pictures = $request->file('pictures');
                foreach ($pictures as $picture) {
                    $file_extension = $picture->extension();

                    $bytes = random_bytes(ceil(64 / 2));
                    $hex = bin2hex($bytes);
                    $file_name = substr($hex, 0, 64);

                    $file_url = '/products/' . $file_name . '.' . $file_extension;
                    Storage::put($file_url, file_get_contents($picture));
                    $product->pictures()->save(
                        new File([
                            'url' => $file_url,
                        ])
                    );
                }
            }

            return response()->json([
                'message' => 'Product added successfully',
                'id' => $product->id,
                'product' => $product->load(['pictures', 'authorTeacher.user']),
            ], 201);
        });
    }

    public function update_product(UpdateProductRequest $request, $id)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($request, $validated, $id) {
            $product = Product::find($id);

            if (!$product) {
                return response()->json(['message' => 'Product not found'], 404);
            }
            $product->name = $validated['name'];
            $product->price = $validated['price'];
            $product->qte = $validated['qte'];
            $product->description = $validated['description'] ?? null;
            $product->purchase_date = $validated['purchase_date'] ?? null;
            $product->purchase_price = $validated['purchase_price'] ?? ($product->purchase_price ?? 0);
            $product->tags = $validated['tags'] ?? null;
            $product->level = $validated['level'] ?? ($product->level ?? '');

            $ownership = $this->resolveOwnershipAttributes($validated, $product);
            $product->fill($ownership);

            if ($request->has('keep_photo_ids')) {
                $keepIds = $validated['keep_photo_ids'] ?? [];
                if (empty($keepIds)) {
                    $product->pictures()->delete();
                } else {
                    $product->pictures()->whereNotIn('id', $keepIds)->delete();
                }
            } else {
                $product->pictures()->delete();
            }

            $images = $request->file('pictures');
            if ($images) {
                foreach ($images as $image) {
                    $file_extension = $image->extension();

                    $bytes = random_bytes(ceil(64 / 2));
                    $hex = bin2hex($bytes);
                    $file_name = substr($hex, 0, 64);

                    $file_url = '/products/' . $file_name . '.' . $file_extension;

                    Storage::put($file_url, file_get_contents($image));

                    $product->pictures()->create(['url' => $file_url]);
                }
            }

            $product->save();

            return response()->json(['message' => 'Product updated successfully'], 200);
        });
    }

    public function show_product($id)
    {
        $product = Product::with(['pictures', 'authorTeacher.user'])->findOrFail($id);

        if (!$product) {
            return response()->json(['message' => 'Product not found'], 404);
        }

        return response()->json($product, 200);
    }

    /**
     * Normalize product ownership & author royalty attributes, clearing author cut fields when school-owned.
     */
    protected function resolveOwnershipAttributes(array $validated, ?Product $product = null): array
    {
        $ownershipType = $validated['ownership_type'] ?? $product?->ownership_type ?? 'school';

        if ($ownershipType === 'school') {
            return [
                'ownership_type' => 'school',
                'author_teacher_id' => null,
                'author_name' => null,
                'author_cut_type' => null,
                'author_cut_value' => null,
            ];
        }

        $hasOwnershipInPayload = array_key_exists('ownership_type', $validated);
        $authorName = array_key_exists('author_name', $validated)
            ? (trim((string) $validated['author_name']) ?: null)
            : ($hasOwnershipInPayload ? null : $product?->author_name);

        return [
            'ownership_type' => $ownershipType,
            'author_teacher_id' => $ownershipType === 'teacher'
                ? (array_key_exists('author_teacher_id', $validated)
                    ? $validated['author_teacher_id']
                    : ($hasOwnershipInPayload ? null : $product?->author_teacher_id))
                : null,
            'author_name' => $ownershipType === 'author' ? $authorName : null,
            'author_cut_type' => array_key_exists('author_cut_type', $validated)
                ? ($validated['author_cut_type'] ?? 'percentage')
                : ($product?->author_cut_type ?? 'percentage'),
            'author_cut_value' => array_key_exists('author_cut_value', $validated)
                ? ($validated['author_cut_value'] !== null && $validated['author_cut_value'] !== ''
                    ? (float) $validated['author_cut_value']
                    : null)
                : $product?->author_cut_value,
        ];
    }

    public function delete_product($id)
    {
        $product = Product::with(['pictures'])->findOrFail($id);

        if ($product->orders()->exists()) {
            return response()->json([
                'message' => 'Cannot delete a product that is referenced by existing orders.',
            ], 422);
        }

        foreach ($product->pictures as $picture) {
            $picture->delete();
        }

        $product->delete();

        return response()->json(['message' => 'Product and associated pictures deleted successfully'], 200);
    }
}
