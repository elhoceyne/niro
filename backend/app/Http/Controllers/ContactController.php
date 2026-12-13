<?php

namespace App\Http\Controllers;

use App\Http\Requests\Core\StoreContactRequest;
use App\Http\Requests\Core\UpdateContactRequest;
use App\Models\Contact;

class ContactController extends Controller
{
    public function index()
    {
        return Contact::all();
    }

    public function store(StoreContactRequest $request)
    {
        return Contact::create($request->validated());
    }

    public function show($id)
    {
        return Contact::findOrFail($id);
    }

    public function update(UpdateContactRequest $request, $id)
    {
        $contact = Contact::findOrFail($id);
        $contact->update($request->validated());

        return $contact;
    }

    public function destroy($id)
    {
        $contact = Contact::findOrFail($id);
        $contact->delete();

        return response()->json(null, 204);
    }
}
