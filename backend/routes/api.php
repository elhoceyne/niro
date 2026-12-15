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
use App\Http\Controllers\Api\School\PrincipalDeskController;
use App\Http\Controllers\Api\Library\OrderController;
use App\Http\Controllers\Api\Library\ProductController;
use App\Http\Controllers\Api\Auth\WalletController;
use App\Http\Controllers\Api\Saas\SchoolController;
use App\Http\Controllers\Api\Saas\DepartmentController;
use App\Http\Controllers\Api\Saas\PublicCatalogController;
use App\Http\Controllers\Api\Saas\GlobalSaasController;
use App\Http\Controllers\Api\Saas\NiroPlatformController;
use App\Http\Controllers\Api\Financials\TransactionLedgerController;
use App\Http\Controllers\Api\Financials\PayoutController;
use App\Http\Controllers\Api\Builder\LandingPageController;
use App\Http\Controllers\Api\Builder\TemplateController;
use App\Http\Controllers\Api\AiAgent\AiAgentController;
use App\Http\Controllers\Api\AiAgent\AiKillSwitchController;
use App\Http\Controllers\Api\ELearn\CourseController as ELearnCourseController;
use App\Http\Controllers\Api\ELearn\ELearnDashboardController;
use App\Http\Controllers\Api\ELearn\MeetingController as ELearnMeetingController;
use App\Http\Controllers\Api\ELearn\WhiteboardController as ELearnWhiteboardController;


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

Route::post('/password/forgot', [AuthController::class, 'forgotpassword']);
Route::post('/password/reset', [AuthController::class, 'restpassword']);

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
    Route::get('/bootstrap', [AuthController::class, 'bootstrap']);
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
Route::post('/auth/firebase/google', [AuthController::class, 'firebase_google_login']);
Route::get('/levels', [LevelController::class, 'index']);
Route::get('/teachers/all-details', [TeacherController::class, 'all_details']);
Route::get('/groups/all-details', [GroupController::class, 'all']);
Route::get('/groups/{id}/all-details', [GroupController::class, 'groupDetails']);
Route::get('/dawarat/all-details', [DawaratController::class, 'all']);
Route::get('/dawarat/{id}/seating', [DawaratController::class, 'seating']);
Route::get('/files', [AuthController::class, 'getFile']);
Route::post('/guest-ticket', [TicketController::class, 'createGuest']);
Route::post('/guest-order', [UserController::class, 'create']);

// Public SaaS Directory & Tenant Landing Pages
Route::prefix('public')->group(function () {
    Route::post('/schools/register', [SchoolController::class, 'publicRegister']);
    Route::get('/schools', [SchoolController::class, 'publicIndex']);
    Route::get('/schools/{slug}', [SchoolController::class, 'publicShow']);
    Route::get('/schools/{slug}/catalog', [PublicCatalogController::class, 'catalog']);
    Route::get('/schools/{slug}/elearn/courses', [ELearnCourseController::class, 'publicIndex']);
    Route::get('/schools/{slug}/ai-agent', [AiAgentController::class, 'publicConfig']);
    Route::post('/schools/{slug}/ai-agent/chat', [AiAgentController::class, 'publicChat']);
    Route::get('/schools/{schoolSlug}/departments/{departmentSlug}', [DepartmentController::class, 'publicShow']);
    Route::get('/pages/{schoolSlug}', [LandingPageController::class, 'publicPage']);
    Route::get('/pages/{schoolSlug}/p/{pageSlug}', [LandingPageController::class, 'publicSchoolPage']);
    Route::get('/pages/{schoolSlug}/{departmentSlug}', [LandingPageController::class, 'publicPage']);
    Route::get('/pages/{schoolSlug}/{departmentSlug}/p/{pageSlug}', [LandingPageController::class, 'publicPage']);
});

Route::prefix('products')
    ->controller(ProductController::class)
    ->group(function () {
        Route::get('/', 'index');
        Route::get('/{id}', 'show_product');
    });


// Verified routes (require email verification)
Route::middleware(['auth-api-token'])->group(function () {
    Route::get('/school/options', [LevelController::class, 'options']);
    Route::get('/user.verify/{id}', [AuthController::class, 'verify_user_existence']);
    Route::post('/create-user/{id}', [AuthController::class, 'create_user']);

    Route::prefix('wallet')->controller(WalletController::class)
        ->group(function () {
            Route::post('/add', 'add');
            Route::post('/deposit', 'deposit');
            Route::put('/{id}/settings', 'updateSettings');
            Route::get('/{id}', 'show');
        });
    Route::get('/transactions/{id?}', [WalletController::class, 'transactions']);

    Route::prefix('ledger/transactions')->controller(TransactionLedgerController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::get('/export', 'exportCsv');
        });

    Route::prefix('payouts')->controller(PayoutController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::get('/preview', 'preview');
            Route::post('/settle', 'settle');
            Route::post('/{id}/void', 'void');
            Route::get('/export', 'exportCsv');
        });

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
            Route::post('/{student_id}/activate', 'activate');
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
            Route::post('/pay-group', 'payForGroup');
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
            Route::get('/overview', 'overview');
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
        ->middleware('school.feature:online_exams')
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
        ->middleware('school.feature:dawarat')
        ->controller(AmphiController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::get('/{id}', 'show');
            Route::post('/', 'store');
            Route::put('/{id}', 'update');
            Route::delete('/{id}', 'delete');
        });
    Route::prefix('dawarat')
        ->middleware('school.feature:dawarat')
        ->controller(DawaratController::class)
        ->group(function () {
            Route::get('/daily', 'groups_per_day');
            Route::get('/details', 'all_details');
            Route::get('/teachers', 'teachers');
            Route::get('/sessions/{sessionId}/teachers', 'sessionTeachers');
            Route::put('/sessions/{sessionId}/teachers', 'syncSessionTeachers');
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
        ->middleware('school.feature:dawarat')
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
        ->middleware('school.feature:library')
        ->controller(UserController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::get('/orders', 'getOrders');
            Route::get('/receipts', 'getReceipts');
            Route::get('/{id}', 'show');
            Route::post('/', 'store');
            Route::put('/{id}', 'update');
            Route::delete('/{id}', 'delete');
        });
    Route::prefix('orders')
        ->middleware('school.feature:library')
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
        ->middleware('school.feature:library')
        ->controller(ProductController::class)
        ->group(function () {
            Route::post('/', 'create_product');
            Route::post('/{id}', 'update_product');
            Route::delete('/{id}', 'delete_product');
        });

    // Multi-Tenant SaaS Schools & Departments
    Route::prefix('schools')
        ->controller(SchoolController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::post('/', 'store');
            Route::get('/{id}', 'show');
            Route::put('/{id}', 'update');
            Route::delete('/{id}', 'destroy');
            Route::post('/{id}/validate', 'validateSchool');
            Route::post('/{id}/switch', 'switchSchool');
            Route::get('/{id}/members', 'members');
            Route::post('/{id}/members', 'addMember');
            Route::delete('/{id}/members/{userId}', 'removeMember');
            Route::get('/{id}/staff', 'staff');
            Route::put('/{id}/staff/{userId}/permissions', 'syncStaffPermissions');
        });

    Route::prefix('saas')
        ->controller(GlobalSaasController::class)
        ->group(function () {
            Route::get('/global-overview', 'overview');
            Route::get('/global-overview/export', 'exportCsv');
            Route::post('/subscriptions/record', 'recordSubscriptionPayment');
        });

    Route::prefix('principal-desk')
        ->controller(PrincipalDeskController::class)
        ->group(function () {
            Route::get('/overview', 'overview');
            Route::get('/students/{studentId}/summary', 'studentSummary');
            Route::post('/students/{studentId}/groups/{groupId}/stop', 'stopGroupSubscription');
            Route::post('/teachers/{teacherId}/notify', 'notifyTeacher');
        });

    Route::prefix('saas/platform')
        ->controller(NiroPlatformController::class)
        ->group(function () {
            Route::get('/plans', 'plans');
            Route::post('/plans', 'storePlan');
            Route::put('/plans/{id}', 'updatePlan');
            Route::delete('/plans/{id}', 'deletePlan');
            Route::get('/clients', 'clients');
            Route::get('/employees', 'employees');
            Route::post('/employees', 'createEmployee');
            Route::put('/employees/{userId}/assignments', 'syncEmployeeAssignments');
            Route::get('/expenses', 'expenses');
            Route::post('/expenses', 'storeExpense');
            Route::put('/expenses/{id}', 'updateExpense');
            Route::post('/expenses/{id}/pay', 'payExpense');
            Route::delete('/expenses/{id}', 'deleteExpense');
            Route::get('/financials', 'financials');
            Route::post('/wallet/adjust', 'walletAdjust');
        });

    Route::prefix('parent')
        ->controller(ParentController::class)
        ->group(function () {
            Route::get('/portal', 'portal');
            Route::post('/wallet/deposit', 'depositChildWallet');
            Route::post('/wallet/allocate', 'allocateToChildSchool');
            Route::post('/checkouts/pay', 'payChildCheckouts');
        });

    Route::get('/me/portal', [UserController::class, 'myCrossSchoolPortal']);

    Route::prefix('schools/{schoolId}/departments')
        ->controller(DepartmentController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::post('/', 'store');
            Route::post('/reorder', 'reorder');
            Route::get('/{departmentId}', 'show');
            Route::put('/{departmentId}', 'update');
            Route::delete('/{departmentId}', 'destroy');
        });

    // Elementor Landing Page Builder & Templates
    Route::prefix('landing-pages')
        ->controller(LandingPageController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::post('/', 'store');
            Route::get('/{id}', 'show');
            Route::put('/{id}', 'update');
            Route::delete('/{id}', 'destroy');
            Route::post('/{id}/publish', 'publish');
            Route::post('/{id}/unpublish', 'unpublish');
            Route::post('/{id}/duplicate', 'duplicate');
            Route::get('/{id}/revisions', 'revisions');
            Route::post('/{id}/revisions/{revisionId}/restore', 'restoreRevision');
        });

    Route::prefix('builder/templates')
        ->controller(TemplateController::class)
        ->group(function () {
            Route::get('/', 'index');
            Route::post('/', 'store');
            Route::delete('/{id}', 'destroy');
        });

    // Per-School AI Agent Configuration, Playground & Analytics
    Route::prefix('schools/{schoolId}/ai-agent')
        ->middleware('school.feature:ai_agent')
        ->controller(AiAgentController::class)
        ->group(function () {
            Route::get('/', 'show');
            Route::put('/', 'update');
            Route::get('/analytics', 'analytics');
            Route::post('/test', 'testChat');
        });

    // 3-Tier AI Kill Switches (Global, Per-School, Per-User)
    Route::get('/ai-agent/kill-switch', [AiKillSwitchController::class, 'status']);
    Route::post('/ai-agent/kill-switch/global', [AiKillSwitchController::class, 'toggleGlobal']);
    Route::prefix('schools/{schoolId}/ai-agent/kill-switch')
        ->controller(AiKillSwitchController::class)
        ->group(function () {
            Route::post('/', 'toggleSchool');
            Route::post('/users', 'toggleUser');
            Route::delete('/users/{switchId}', 'destroySwitch');
        });
});

// E-Learn Video & Media Byte-Range Streaming (supports Authorization header or ?token=)
Route::middleware(['query-token-bearer', 'auth-api-token', 'elearn-enabled'])
    ->get('/elearn/lessons/{lessonId}/stream', [ELearnCourseController::class, 'streamLessonMedia']);

// E-Learn Portal APIs (Whiteboards, WebRTC Meetings, Courses & Progress)
Route::middleware(['auth-api-token', 'elearn-enabled'])
    ->prefix('elearn')
    ->group(function () {
        Route::get('/overview', [ELearnDashboardController::class, 'overview']);
        Route::post('/media/upload', [ELearnCourseController::class, 'uploadMedia']);

        Route::prefix('whiteboards')->controller(ELearnWhiteboardController::class)->group(function () {
            Route::get('/', 'index');
            Route::post('/', 'store');
            Route::post('/join/{code}', 'joinByCode');
            Route::get('/{id}', 'show');
            Route::put('/{id}', 'update');
            Route::delete('/{id}', 'destroy');
            Route::post('/{id}/elements/sync', 'syncElements');
            Route::get('/{id}/sync', 'pollSync');
            Route::post('/{id}/cursor', 'updateCursor');
            Route::post('/{id}/assets', 'uploadAsset');
        });

        Route::prefix('meetings')->controller(ELearnMeetingController::class)->group(function () {
            Route::get('/', 'index');
            Route::post('/', 'store');
            Route::post('/join/{code}', 'joinByCode');
            Route::get('/{id}', 'show');
            Route::put('/{id}', 'update');
            Route::delete('/{id}', 'destroy');
            Route::post('/{id}/join', 'join');
            Route::post('/{id}/leave', 'leave');
            Route::post('/{id}/signals', 'sendSignal');
            Route::get('/{id}/signals', 'pollSignals');
            Route::post('/{id}/host-action', 'hostAction');
        });

        Route::prefix('courses')->controller(ELearnCourseController::class)->group(function () {
            Route::get('/', 'index');
            Route::post('/', 'store');
            Route::get('/{id}', 'show');
            Route::put('/{id}', 'update');
            Route::post('/{id}', 'update');
            Route::delete('/{id}', 'destroy');
            Route::post('/{id}/enroll', 'enroll');
            Route::get('/{id}/enrollments', 'enrollments');
            Route::post('/{id}/sections', 'storeSection');
            Route::post('/{id}/lessons', 'storeLesson');
        });

        Route::put('/sections/{sectionId}', [ELearnCourseController::class, 'updateSection']);
        Route::delete('/sections/{sectionId}', [ELearnCourseController::class, 'destroySection']);
        Route::put('/lessons/{lessonId}', [ELearnCourseController::class, 'updateLesson']);
        Route::post('/lessons/{lessonId}', [ELearnCourseController::class, 'updateLesson']);
        Route::delete('/lessons/{lessonId}', [ELearnCourseController::class, 'destroyLesson']);
        Route::post('/lessons/{lessonId}/progress', [ELearnCourseController::class, 'updateProgress']);
    });

