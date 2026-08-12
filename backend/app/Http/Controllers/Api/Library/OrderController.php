<?php

namespace App\Http\Controllers\Api\Library;

use App\Http\Controllers\Controller;
use App\Models\Address;
use App\Models\Client;
use App\Models\Level;
use App\Models\Order;
use App\Models\PhoneNumber;
use App\Models\Product;
use App\Models\Receipt;
use App\Models\Student;
use App\Models\Supervisor;
use App\Models\Teacher;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\DB;
use App\Mail\WelcomeEmail;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

class OrderController extends Controller
{
    public function index()
    {
        $orders = Order::with('products.pictures', 'client.user')->get();
        return response()->json($orders, 200);
    }

    public function create_order_client(Request $request, $id)
    {
        $request->validate([
            'products' => 'required|array',
            'products.*.id' => 'required|uuid',
            'products.*.qte' => 'required|integer|min:1',
        ]);

        return DB::transaction(function () use ($request, $id) {
            $user = User::find($id);

            $order = Order::create([
                'status' => 'pending',
            ]);

            if ($user['role'] == 'client') {
                $user->client->orders()->save($order);
            }
            $total = 0;

            foreach ($request->products as $product) {
                $product_data = Product::find($product['id']);

                if (!$product_data) {
                    return response()->json(['message' => 'Product not found'], 404);
                }

                $qte = $product['qte'];
                $price = $product_data->price;

                $order->products()->attach($product_data->id, [
                    'qte' => $qte,
                    'price' => $price,
                ]);

                $total += $qte * $price;
            }

            $order->total = $total;
            $order->save();

            return response()->json(['message' => 'Order created successfully'], 201);
        });
    }
    public function show_order_products($id)
    {
        $order = Order::with('products.pictures', 'client.user')->findOrFail($id);

        if (!$order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        return response()->json($order, 200);
    }

    public function order_status(Request $request, $id)
    {
        $action = $request->input('action');
        $order = Order::findOrFail($id);

        if (!$order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        $order->status = $action;
        $order->save();

        return response()->json(['message' => 'Status updated successfully'], 200);
    }

    public function order_pay(Request $request, $id)
    {
        return DB::transaction(function () use ($request, $id) {
            $order = Order::find($id);

            if (!$order) {
                return response()->json(['message' => 'Order not found'], 404);
            } else if ($order->status != "pending") {
                return response()->json(['message' => 'check order status'], 400);
            }
            $admin = User::where("role", "=", "admin")->first();
            $amount =  $order->total;

            $user = $admin;
            $user->wallet->balance += $amount;
            $user->wallet->save();

            $user->transactions()->save(new Transaction([
                "amount" => $amount,
            ]));

            $order->status = "paid";
            $order->save();

            $receipt = new Receipt([
                'total' => $request->total,
                'date' => now(),
            ]);

            $receipt->order()->associate($order);

            $receipt->save();
            $order->load(["products", "client.user"]);
            return response()->json($receipt, 200);
        });
    }

    public function delete_order($id)
    {
        $order = Order::findOrFail($id);
        if ($order->status !== "paid") {
            $order->products()->detach();
            $order->delete();
        }
        return response()->json(200);
    }

    public function create_client(Request $request)
    {

        return DB::transaction(function () use ($request) {
            $user = User::where('email', $request->email)->first();
            if ($user) {
                return response()->json($user, 201);
            }
            $request->validate([
                'firstname' => ['required', 'string', 'max:255'],
                'lastname' => ['required', 'string', 'max:255'],
                'birthdate' => ['required', 'string', 'max:255'],
                'birthplace' => ['required', 'string', 'max:255'],
                'email' => [
                    'required',
                    'string',
                    'email',
                    'max:255',
                    'unique:' . User::class,
                ],
            ]);

            $client = Client::create([]);
            $user = User::create([
                'email' => $request->email,
                'firstname' => $request->firstname,
                'lastname' => $request->lastname,
                'birthplace' => $request->birthplace,
                'birthdate' => $request->birthdate,
                'role' => $request->role,
                'gender' => $request->gender,
            ]);
            $user->client()->save($client);

            $user->phone_numbers()->delete();
            $user->phone_numbers()->createMany(
                collect($request->phone_numbers ?? [])
                    ->map(fn($phone) => ['value' => $phone])
                    ->toArray()
            );

            if ($request->wilaya && $request->city && $request->street) {
                $address = new Address([
                    'city' => $request->city,
                    'wilaya' => $request->wilaya,
                    'street' => $request->street,
                ]);
                $user->address()->save($address);
            }
            if ($user->role == 'teacher') {
                $user->teacher()->save(new Teacher([
                    'modules' => implode("|", $request->modules),
                    'levels' => implode("|", $request->levels),
                    'percentage' => $request->percentage,
                ]));
            } elseif ($user->role == 'student') {
                $level = Level::find($request->level_id);
                $student = new Student();
                $user->student()->save($student);
                $level->students()->save($student);
                return Student::with(['user', 'level'])->find($student->id);
            } elseif ($user->role == 'supervisor') {
                $user->supervisor()->save(new Supervisor());
            }
            $client->save();
            $password = Str::upper(Str::random(6));
            $user->update(['password' => Hash::make($password)]);

            $content = Storage::get('default-profile-picture.jpeg');
            if ($content !== null) {
                $bytes = random_bytes(ceil(64 / 2));
                $hex = bin2hex($bytes);
                $file_name = substr($hex, 0, 64);
                $file_url = '/avatars/' . $file_name . '.jpeg';
                Storage::put($file_url, $content);
                $user->profile_picture()->updateOrCreate(['url' => $file_url]);
            }

            try {
                $mailData = [
                    'url' => env('APP_URL') . '/api/email/verify?id=' . $user->id . '&code=' . $user->password,
                    'firstname' => $request->firstname,
                    'lastname' => $request->lastname,
                    'birthplace' => $request->birthplace,
                    'birthdate' => $request->birthdate,
                    'email' => $user->email,
                    'code' => $password,
                    'gender' => $request->gender,
                ];
                $user->save();
                Mail::to($user)->queue(new WelcomeEmail($mailData));
            } catch (\Throwable $th) {
            }

            $order = Order::create([
                'status' => 'pending',
            ]);

            if ($user['role'] == 'client') {
                $user->client->orders()->save($order);
            }
            $total = 0;

            foreach ($request->products as $product) {
                $product_data = Product::find($product['id']);

                if (!$product_data) {
                    return response()->json(['message' => 'Product not found'], 404);
                }

                $qte = $product['qte'];
                $price = $product_data->price;

                $order->products()->attach($product_data->id, [
                    'qte' => $qte,
                    'price' => $price,
                ]);

                $total += $qte * $price;
            }

            $order->total = $total;
            $order->save();

            return response()->json(200);
        });
    }

    public function order_receipt($id)
    {
        $order = Order::with(['products.pictures', 'client.user'])->findOrFail($id);
        return response()->json(['receipt' => $order->receipt, 'order' => $order], 200);
    }
}
