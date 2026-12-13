<?php

namespace App\Http\Controllers;

use App\Http\Requests\Core\StoreMessageRequest;
use App\Http\Requests\Core\UpdateMessageRequest;
use App\Models\Message;

class MessageController extends Controller
{
    public function index()
    {
        return Message::all();
    }

    public function store(StoreMessageRequest $request)
    {
        return Message::create($request->validated());
    }

    public function show($id)
    {
        return Message::findOrFail($id);
    }

    public function update(UpdateMessageRequest $request, $id)
    {
        $message = Message::findOrFail($id);
        $message->update($request->validated());

        return $message;
    }

    public function destroy($id)
    {
        $message = Message::findOrFail($id);
        $message->delete();

        return response()->json(null, 204);
    }
}
