<?php

namespace App\Http\Controllers\Api\Builder;

use App\Http\Controllers\Controller;
use App\Http\Requests\Builder\StoreTemplateRequest;
use App\Models\LandingPageTemplate;
use App\Services\StarterLandingTemplates;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use ReflectionMethod;

class TemplateController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $schoolId = $request->query('school_id') ?? app(TenantContext::class)->schoolId();
        $category = $request->query('category');
        $search = $request->query('search');
        $defaultStyles = $this->defaultGlobalStyles();

        $dbQuery = LandingPageTemplate::query()
            ->where(function ($q) use ($schoolId): void {
                $q->where('is_global', true);
                if ($schoolId) {
                    $q->orWhere('school_id', $schoolId);
                }
            });

        if ($category) {
            $dbQuery->where('category', $category);
        }

        if ($search) {
            $dbQuery->where(function ($q) use ($search): void {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        $dbTemplates = $dbQuery
            ->orderByDesc('updated_at')
            ->get()
            ->map(function (LandingPageTemplate $template): array {
                $item = $template->toArray();
                $item['is_preset'] = false;

                return $item;
            });

        $rawPresets = $this->callStarterTemplates('allPresets');
        $presets = collect(is_array($rawPresets) ? $rawPresets : [])
            ->map(function (array $preset, int|string $arrayKey) use ($defaultStyles): array {
                $rawKey = $preset['key'] ?? (is_string($arrayKey) ? $arrayKey : ($preset['id'] ?? (string) $arrayKey));
                $key = Str::after((string) $rawKey, 'preset:');

                return [
                    'id' => 'preset:' . $key,
                    'preset_key' => $key,
                    'school_id' => null,
                    'name' => $preset['name'] ?? Str::title(str_replace(['-', '_'], ' ', $key)),
                    'category' => $preset['category'] ?? 'page',
                    'description' => $preset['description'] ?? null,
                    'thumbnail' => $preset['thumbnail'] ?? null,
                    'schema' => $preset['schema'] ?? [],
                    'global_styles' => $preset['global_styles'] ?? $defaultStyles,
                    'is_global' => true,
                    'is_preset' => true,
                ];
            });

        if ($category) {
            $presets = $presets->where('category', $category);
        }

        if ($search) {
            $needle = mb_strtolower((string) $search);
            $presets = $presets->filter(function (array $preset) use ($needle): bool {
                $name = mb_strtolower((string) ($preset['name'] ?? ''));
                $description = mb_strtolower((string) ($preset['description'] ?? ''));

                return str_contains($name, $needle) || str_contains($description, $needle);
            });
        }

        return response()->json(
            $dbTemplates->concat($presets->values())->values()
        );
    }

    public function store(StoreTemplateRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $schoolId = $validated['school_id'] ?? app(TenantContext::class)->schoolId();

        $template = LandingPageTemplate::create([
            'school_id' => $schoolId,
            'name' => $validated['name'],
            'category' => $validated['category'] ?? 'page',
            'description' => $validated['description'] ?? null,
            'thumbnail' => $validated['thumbnail'] ?? null,
            'schema' => $validated['schema'],
            'global_styles' => $validated['global_styles'] ?? $this->defaultGlobalStyles(),
            'is_global' => (bool) ($validated['is_global'] ?? false),
            'created_by' => $request->user()?->id,
        ]);

        $payload = $template->toArray();
        $payload['is_preset'] = false;

        return response()->json($payload, 201);
    }

    public function destroy(string $id): JsonResponse
    {
        if (str_starts_with($id, 'preset:')) {
            return response()->json(['message' => 'Built-in preset templates cannot be deleted'], 422);
        }

        $template = LandingPageTemplate::findOrFail($id);
        $template->delete();

        return response()->json(['message' => 'Template deleted successfully']);
    }

    /**
     * @return array<string, mixed>
     */
    private function defaultGlobalStyles(): array
    {
        $styles = $this->callStarterTemplates('globalStylesDefaults');

        return is_array($styles) ? $styles : [];
    }

    private function callStarterTemplates(string $method, mixed ...$args): mixed
    {
        if (! class_exists(StarterLandingTemplates::class) || ! method_exists(StarterLandingTemplates::class, $method)) {
            return null;
        }

        $reflection = new ReflectionMethod(StarterLandingTemplates::class, $method);

        if ($reflection->isStatic()) {
            return StarterLandingTemplates::$method(...$args);
        }

        return app(StarterLandingTemplates::class)->$method(...$args);
    }
}
