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
            ['id', 'name', 'purchase_price', 'price', 'qte', 'description', 'level', 'tags', 'purchase_date', 'created_at', 'updated_at']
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

        $products = $productsQuery->with('pictures')->orderBy($sortBy, $sortDirection)
            ->paginate($perPage);

        return $products;
    }

    public function create_product(StoreProductRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($request, $validated) {
            $product = Product::create([
                'name' => $validated['name'],
                'price' => $validated['price'],
                'qte' => $validated['qte'],
                'description' => $validated['description'] ?? null,
                'purchase_date' => $validated['purchase_date'] ?? null,
                'purchase_price' => $validated['purchase_price'] ?? 0,
                'tags' => $validated['tags'] ?? null,
                'level' => $validated['level'] ?? '',
            ]);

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

            return response()->json(['message' => 'Product added successfully'], 201);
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
        $product = Product::with(['pictures'])->findOrFail($id);

        if (!$product) {
            return response()->json(['message' => 'Product not found'], 404);
        }

        return response()->json($product, 200);
    }

    public function delete_product($id)
    {
        $product = Product::with(['pictures'])->findOrFail($id);

        if (!$product) {
            return response()->json(['message' => 'Product not found'], 404);
        }

        foreach ($product->pictures as $picture) {
            $picture->delete();
        }

        $product->delete();

        return response()->json(['message' => 'Product and associated pictures deleted successfully'], 200);
    }
}
