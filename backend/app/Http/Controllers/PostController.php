<?php

namespace App\Http\Controllers;

use App\Http\Requests\Core\StorePostRequest;
use App\Http\Requests\Core\UpdatePostRequest;
use App\Models\Notification;
use App\Models\Post;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PostController extends Controller
{
    public function index()
    {
        $posts = Post::with(['user.profile_picture', 'photos'])->get();

        return response()->json($posts, 200);
    }

    public function show($id)
    {
        $post = Post::with(['user.profile_picture', 'photos'])->findOrFail($id);

        return response()->json($post, 200);
    }

    public function create(StorePostRequest $request)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($request, $validated) {
            $author = User::findOrFail($request->user()->id);
            $post = $author->posts()->create([
                'title' => $validated['title'],
                'content' => $validated['content'],
            ]);

            $this->storePostImages($post, $request->file('uploaded_images'));

            $authorName = trim(($author->firstname ?? '') . ' ' . ($author->lastname ?? ''));
            $now = Carbon::now();
            $recipientIds = User::where('id', '!=', $author->id)->pluck('id');

            if ($recipientIds->isNotEmpty()) {
                $rows = $recipientIds->map(fn ($recipientId) => [
                    'id' => (string) Str::uuid(),
                    'type' => 'info',
                    'title' => 'New Post',
                    'content' => 'new post created by: ' . $authorName . ' at: ' . $now,
                    'displayed' => false,
                    'user_id' => $recipientId,
                    'created_at' => $now,
                    'updated_at' => $now,
                ])->all();

                foreach (array_chunk($rows, 500) as $chunk) {
                    Notification::insert($chunk);
                }
            }

            return response()->json($post->load(['user.profile_picture', 'photos']), 201);
        });
    }

    public function delete($id)
    {
        $post = Post::with('photos')->findOrFail($id);
        foreach ($post->photos as $photo) {
            if ($photo->url && Storage::exists($photo->url)) {
                Storage::delete($photo->url);
            }
            $photo->delete();
        }
        $post->delete();

        return response()->json(['message' => 'Post deleted successfully'], 200);
    }

    public function update(UpdatePostRequest $request, $id)
    {
        $validated = $request->validated();

        return DB::transaction(function () use ($request, $validated, $id) {
            $post = Post::with('photos')->findOrFail($id);
            $post->update([
                'title' => $validated['title'],
                'content' => $validated['content'],
            ]);

            if ($request->has('keep_photo_ids')) {
                $keepIds = $validated['keep_photo_ids'] ?? [];
                foreach ($post->photos->whereNotIn('id', $keepIds) as $photo) {
                    if ($photo->url && Storage::exists($photo->url)) {
                        Storage::delete($photo->url);
                    }
                    $photo->delete();
                }
            }

            $this->storePostImages($post, $request->file('uploaded_images'));

            return response()->json($post->fresh(['user.profile_picture', 'photos']), 200);
        });
    }

    private function storePostImages(Post $post, ?array $images): void
    {
        if (empty($images)) {
            return;
        }

        foreach ($images as $image) {
            $file_name = substr(bin2hex(random_bytes(32)), 0, 64);
            $file_url = '/posts/' . $file_name . '.' . $image->extension();
            Storage::put($file_url, file_get_contents($image));
            $post->photos()->create(['url' => $file_url]);
        }
    }
}
