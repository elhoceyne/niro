<?php

use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PostController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\MessageController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\ContactController;
use App\Http\Controllers\Api\Archive\MarkSheetController;
use App\Http\Controllers\Api\Auth\ReceiptController;
use App\Http\Controllers\Api\Auth\UserController;
use App\Http\Controllers\Api\Dawarat\AmphiController;
use App\Http\Controllers\Api\Dawarat\DawaratController;
use App\Http\Controllers\Api\Dawarat\PresenceController;
use App\Http\Controllers\Api\Dawarat\TicketController;
use App\Http\Controllers\Api\School\AttendanceController;
use App\Http\Controllers\Api\School\CheckoutController;
use App\Http\Controllers\Api\School\ExamController;
use App\Http\Controllers\Api\School\ExpensesController;
use App\Http\Controllers\Api\School\FeeInscriptionController;
use App\Http\Controllers\Api\School\FinancialController;
use App\Http\Controllers\Api\School\GroupController;
use App\Http\Controllers\Api\School\LevelController;
use App\Http\Controllers\Api\School\ParentController;
use App\Http\Controllers\Api\School\SessionController;
use App\Http\Controllers\Api\School\StudentController;
use App\Http\Controllers\Api\School\TeacherController;
use App\Http\Controllers\Api\Library\OrderController;
use App\Http\Controllers\Api\Library\ProductController;
use App\Http\Controllers\Api\Auth\WalletController;


/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
|
| Here is where you can register API routes for your application. These
| routes are loaded by the RouteServiceProvider and all of them will
| be assigned to the "api" middleware group. Make something great!
|
*/

Route::prefix('contacts')
    ->controller(ContactController::class)
    ->group(function () {
        Route::get('/', 'index');
        Route::post('/', 'store');
        Route::get('/{id}', 'show');
        Route::put('/{id}', 'update');
        Route::delete('/{id}', 'destroy');
    });

// Route::middleware(['client'])->group(function () {
// });

Route::post('/login', [AuthController::class, 'login']);
Route::post('/register', [AuthController::class, 'register']);
Route::post('/auth/{provider}/login', [AuthController::class, 'provider_login',]);
Route::post('/password/forgot', [AuthController::class, 'forgotpassword']);
Route::post('/password/reset', [AuthController::class, 'restpassword']);

Route::post('/users/create', [AuthController::class, 'create']);

Route::get('/profile/{id}', [AuthController::class, 'show']);

Route::get('/users', [AuthController::class, 'users']);
Route::get('/files', [AuthController::class, 'getFile']);

Route::prefix('posts')
    ->controller(PostController::class)
    ->group(function () {
        Route::get('/', 'index');
        Route::get('/{id}', 'show');
    });


Route::prefix('notifications')
    ->controller(NotificationController::class)
    ->group(function () {
        Route::post('/', 'send');
    });

Route::middleware(['auth:api'])->group(function () {
    Route::get('/users/{id}/avatar', [AuthController::class, 'getFile']);
    Route::post('/email/verify', [AuthController::class, 'verify']);
    Route::post('/email/resent/code', [AuthController::class, 'resent_verification',]);
    Route::get('/email/isverified', [AuthController::class, 'email_verified']);
    Route::get('/logout', [AuthController::class, 'logout']);
    Route::delete('/activities/revoke/{id}', [AuthController::class, 'revoke']);
    Route::delete('/activities/clear', [AuthController::class, 'clear_activities']);
    Route::get('/verify-token', [AuthController::class, 'verify_token']);
    Route::post('/password/change', [AuthController::class, 'change_password']);
    Route::post('/picture/change/{id?}', [AuthController::class, 'change_profile_picture']);
    Route::put('/users/{id?}', [AuthController::class, 'update']);

    Route::prefix('posts')
        ->controller(PostController::class)
        ->group(function () {
            Route::post('/', 'create');
            Route::delete('/{id}', 'delete');
            Route::put('/{id}', 'update');
        });

    Route::prefix('notifications')
        ->controller(NotificationController::class)
        ->group(function () {
            Route::get('/',  'index');
            Route::put('/seen/all',  'seen_all');
            Route::delete('/clear',  'delete_all');
            Route::get('/all',  'all');
            Route::get('/{id}', 'show');
            Route::put('/seen/{id}', 'seen');
            Route::delete('/{id}', 'delete');
        });

    Route::prefix('messages')
        ->controller(MessageController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::post('/', 'store');
            Route::get('/{id}', 'show');
            Route::put('/{id}', 'update');
            Route::delete('/{id}', 'destroy');
        });
});


Route::post('/register', [AuthController::class, 'store']);
Route::post('/login', [AuthController::class, 'login']);
Route::post('/auth/{provider}/login', [AuthController::class, 'provider_login',]);
Route::get('/levels', [LevelController::class, 'index']);
Route::get('/teachers/all-details', [TeacherController::class, 'all_details']);
Route::get('/groups/all-details', [GroupController::class, 'all']);
Route::get('/groups/{id}/all-details', [GroupController::class, 'groupDetails']);
Route::get('/dawarat/all-details', [DawaratController::class, 'all']);
Route::post('/create-user', [AuthController::class, 'create_user_department']);
Route::get('/files', [AuthController::class, 'getFile']);
Route::post('/guest-ticket', [TicketController::class, 'createGuest']);
Route::post('/guest-order', [UserController::class, 'create']);

Route::prefix('products')
    ->controller(ProductController::class)
    ->group(function () {
        Route::get('/', 'index');
        Route::get('/{id}', 'show_product');
    });


// Verified routes (require email verification)
Route::middleware(['auth-api-token'])->group(function () {
    Route::get('/user.verify/{id}', [AuthController::class, 'verify_user_existence']);
    Route::post('/create-user/{id}', [AuthController::class, 'create_user']);

    Route::prefix('wallet')->controller(WalletController::class)
        ->group(function () {
            Route::post('/add', 'add');
            Route::get('/{id}', 'show');
        });
    Route::get('/transactions/{id?}', [WalletController::class, 'transactions']);

    Route::get('/profile/{id?}', [UserController::class, 'show']);
    Route::put('/profile/{id?}', [UserController::class, 'update']);

    Route::prefix('users')
        ->controller(UserController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::get('/list', 'users_list');
            Route::get('/{id}', 'show');
            Route::put('/{id?}', 'update');
            Route::post('/', 'store');
            Route::delete('/{id}', 'delete');
        });
    Route::prefix('sessions')
        ->controller(SessionController::class)
        ->group(function () {
            Route::get('/details', 'all_details');
            Route::get('/', 'index');
            Route::get('/{id}', 'show');
            Route::post('/{id}/exception', 'except');
            Route::put('/{id}', 'update');
            Route::delete('/{id}', 'delete');
        });
    Route::prefix('levels')
        ->controller(LevelController::class)
        ->group(function () {
            Route::get('/{id}', 'show');
            Route::post('/', 'create');
            Route::put('/{id}', 'update');
            Route::delete('/{id}', 'delete');
        });
    Route::prefix('groups')
        ->controller(GroupController::class)
        ->group(function () {
            Route::get('/daily', 'groups_per_day');
            Route::get('/details', 'all_details');
            Route::get('/', 'index');
            Route::get('/all', 'all');
            Route::get('/{id}', 'show');
            Route::post('/', 'create');
            Route::put('/{id}', 'update');
            Route::delete('/{id}', 'delete');
            Route::get('/{id}/students', 'students');
            Route::get('/{id}/students/unenrolled', 'student_notin_group');
            Route::post('/{id}/students', 'students_create');
            Route::delete('/{id}/students/{student_id}', 'students_delete');
            Route::get('/{id}/sessions', 'sessions');
            Route::post('/{id}/sessions', 'sessions_create');
        });
    Route::prefix('students')
        ->controller(StudentController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::get('/{id}', 'show');
            Route::get('/{id}/checkouts', 'student_checkouts');
            Route::get('/{id}/groups', 'student_group');
            Route::get('/{id}/tickets', 'student_tickets');
            Route::get('/{id}/groups/unenrolled', 'group_notin_student');
            Route::get('/{id}/mark_sheet', 'student_mark_sheets');
            Route::post('/{student_id}/groups', 'student_group_add');
            Route::delete('/{student_id}/groups/{group_id}', 'student_group_remove');
        });
    Route::prefix('teachers')
        ->controller(TeacherController::class)
        ->group(function () {
            Route::get('/details', 'all_details');
            Route::get('/', 'index');
            Route::get('/{id}', 'show');
            Route::post('/sessions/reject', 'reject_session');
            Route::post('/sessions/approve', 'approve_session');
        });
    Route::prefix('parents')
        ->controller(ParentController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::get('/{id}', 'show');
            Route::post('/{id}/students', 'add_student');
            Route::get('/{id}/students', 'students');
        });
    Route::prefix('checkouts')
        ->controller(CheckoutController::class)
        ->group(function () {
            Route::get('', 'index');
            Route::get('/{id}', 'show');
            Route::put('/{id}', 'update');
            Route::post('/pay', 'pay_debt');
            Route::post('/pay_by_sessions/{student_id}', 'pay_by_sessions');
        });


    Route::prefix('user')
        ->controller(UserController::class)
        ->group(function () {
            Route::get('/students', 'students');
            Route::get('/checkouts', 'checkouts');
            Route::get('/exams', 'exams');
            Route::get('/groups', 'groups');
            Route::get('/receipts', 'receipts');
            Route::get('/sessions', 'sessions');
        });

    Route::prefix('marks')
        ->controller(MarkSheetController::class)
        ->group(function () {
            Route::get('/{id}', 'show');
            Route::post('/', 'create');
            Route::put('/{id}', 'update');
            Route::delete('/{id}', 'delete');
            Route::post('/marks', 'add_mark');
            Route::put('/marks/{id}', 'update_mark');
            Route::delete('/marks/{id}', 'delete_mark');
        });

    Route::prefix('receipts')
        ->controller(ReceiptController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::get('/{id}', 'show');
            Route::post('/', 'create');
            Route::delete('/{id}', 'delete');
            Route::put('/{id}', 'update');
        });
    Route::prefix('expenses')
        ->controller(ExpensesController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::get('/{id}', 'show');
            Route::post('/', 'create');
            Route::put('/{id}', 'update');
            Route::delete('/{id}', 'delete');
        });
    Route::prefix('inscription_fees')
        ->controller(FeeInscriptionController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::get('/{id}', 'show');
            Route::post('/', 'create');
            Route::post('/pay', 'pay');
            Route::put('/{id}', 'update');
            Route::delete('/{id}', 'delete');
        });
    Route::prefix('attendance')
        ->controller(AttendanceController::class)
        ->group(function () {
            Route::get('/sessions', 'sessions');
            Route::get('/presences', 'presences');
            Route::delete('/sessions/{presence_id}/cancel', 'cancel_session');
            Route::get('/presence/sheets', 'presence_sheets');
            Route::post('/presence', 'create_presence');
            Route::post('/mark/presence', 'mark_presence');
            Route::post('/remove/presence', 'remove_presence');
        });

    Route::prefix('statistics')
        ->controller(FinancialController::class)
        ->group(function () {
            Route::get('/checkouts', 'checkouts');
            Route::get('/students', 'students');
            Route::get("/employees/financials", 'all_per_employee');
            Route::get('/employees/register', 'register_per_employee');
            Route::get('/employees', 'employee');
            Route::get('/expenses', 'expense');
            Route::get('/inscription_fees', 'fees');
            Route::get('/dashboard', 'stats');
            Route::get('/employee_receipts', 'get_employee_receipts');
            Route::get('/transactions', 'transactions');
            Route::get('/paid_sessions', 'paid_sessions');
        });

    Route::prefix('exams')
        ->controller(ExamController::class)
        ->group(function () {
            Route::post('/', 'store');
            Route::post('/{exam}/student-answers', 'create_answers');
            Route::get('/', 'index');
            Route::delete('/{exam}/close', 'close_exam');
            Route::put('/{exam}/open', 'open_exam');
            Route::delete('/{exam}', 'delete');
            Route::get('/{exam}', 'show');
            Route::get('/{exam}/student/{id}', 'student_exam');
            Route::get('/student/{id}', 'student_exams');
            Route::get('/teacher/{id}', 'teacher_exams');
            Route::put('/{exam}', 'update');
        });


    Route::prefix('amphitheaters')
        ->controller(AmphiController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::get('/{id}', 'show');
            Route::post('/', 'store');
            Route::put('/{id}', 'update');
            Route::delete('/{id}', 'delete');
        });
    Route::prefix('dawarat')
        ->controller(DawaratController::class)
        ->group(function () {
            Route::get('/daily', 'groups_per_day');
            Route::get('/details', 'all_details');
            Route::get('/teachers', 'teachers');
            Route::get('/', 'index');
            Route::get('/all', 'all');
            Route::get('/sessions', 'sessions');
            Route::get('/{id}/sessions', 'dawarat_sessions');
            Route::get('/{id}', 'show');
            Route::post('/', 'create');
            Route::post('/{id}', 'update');
            Route::delete('/{id}', 'delete');
            Route::get('/{id}/students', 'students');
            Route::get('/{id}/students/unenrolled', 'student_notin_group');
            Route::post('/{id}/students', 'students_create');
            Route::delete('/{id}/students/{student_id}', 'students_delete');
            Route::post('/{id}/sessions', 'sessions_create');
        });
    Route::prefix('dawarat/attendance')
        ->controller(PresenceController::class)
        ->group(function () {
            Route::get('/sessions', 'sessions');
            Route::delete('/sessions/{session_id}/cancel', 'cancel_session');
            Route::get('/presence/sheets', 'presence_sheets');
            Route::post('/presence', 'create_presence');
            Route::post('/mark/presence', 'mark_presence');
            Route::post('/remove/presence', 'remove_presence');
        });
    Route::prefix('tickets')
        ->controller(TicketController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::get('/waiting', 'getWaiting');
            Route::get('/{id}', 'show');
            Route::post('/', 'create');
            Route::put('/{id}', 'update');
            Route::delete('/{id}/cancel', 'cancel');
            Route::post('/{id}/pay', 'pay');
            Route::delete('/{id}', 'destroy');
        });



    Route::prefix('clients')
        ->controller(UserController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::get('/{id}', 'show');
            Route::post('/', 'store');
            Route::put('/{id}', 'update');
            Route::delete('/{id}', 'delete');
            Route::get('/orders', 'getOrders');
            Route::get('/receipts', 'getReceipts');
        });
    Route::prefix('orders')
        // ->middleware(['role:admin'])
        ->controller(OrderController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::get('/{id}', 'show_order_products');
            Route::get('/{id}/receipt', 'order_receipt');
            Route::post('/{id}/pay', 'order_pay');
            Route::put('/{id}', 'order_status');
            Route::delete('/{id}', 'delete_order');
            Route::post('/clients/{id}', 'create_order_client');
            Route::post('/',  'create_client');
        });
    Route::prefix('products')
        // ->middleware(['role:admin'])
        ->controller(ProductController::class)
        ->group(function () {
            Route::post('/', 'create_product');
            Route::post('/{id}', 'update_product');
            Route::delete('/{id}', 'delete_product');
        });
});

