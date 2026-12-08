<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BookController;
use App\Http\Controllers\Api\BootstrapController;
use App\Http\Controllers\Api\DepartmentController;
use App\Http\Controllers\Api\PortalController;
use App\Http\Controllers\Api\ProjectController;
use App\Http\Controllers\Api\StudentController;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/push-tokens', [AuthController::class, 'pushToken']);
    Route::get('/bootstrap', [BootstrapController::class, 'show']);

    // head
    Route::post('/teachers', [DepartmentController::class, 'addTeacher']);
    Route::delete('/teachers/{id}', [DepartmentController::class, 'removeTeacher']);
    Route::patch('/teachers/{id}', [AdminController::class, 'updateTeacher']);
    Route::put('/admin/workspace', [AdminController::class, 'saveWorkspace']);
    Route::post('/admin/apply', [AdminController::class, 'apply']);
    Route::put('/offerings/{id}/parts', [AdminController::class, 'setParts']);
    Route::put('/settings/coordinator', [DepartmentController::class, 'setCoordinator']);
    Route::post('/offerings/{id}/review', [DepartmentController::class, 'review']);
    Route::put('/admin/targets', [PortalController::class, 'saveTargets']);
    Route::post('/admin/activity', [PortalController::class, 'logActivity']);
    Route::post('/dept-notices', [PortalController::class, 'postNotice']);
    Route::patch('/dept-notices/{id}', [PortalController::class, 'updateNotice'])->whereNumber('id');
    Route::delete('/dept-notices/{id}', [PortalController::class, 'deleteNotice'])->whereNumber('id');
    Route::put('/offerings/{id}/checklist', [PortalController::class, 'setChecklist']);
    // coordinator
    Route::post('/offerings', [DepartmentController::class, 'saveOffering']);
    Route::put('/offerings/{id}', [DepartmentController::class, 'saveOffering']);
    Route::delete('/offerings/{id}', [DepartmentController::class, 'deleteOffering']);

    // course books (CO-PO workbook)
    Route::get('/books/{id}', [BookController::class, 'show']);
    Route::put('/books/{id}', [BookController::class, 'create']);
    Route::patch('/books/{id}', [BookController::class, 'patch']);

    // attendance
    Route::post('/offerings/{id}/class-sessions', [AttendanceController::class, 'create']);
    Route::delete('/class-sessions/{id}', [AttendanceController::class, 'destroy']);
    Route::put('/class-sessions/{id}/attendance', [AttendanceController::class, 'submit']);
    Route::post('/offerings/{id}/attendance-warnings', [AttendanceController::class, 'warn']);

    // students
    Route::post('/feedback', [StudentController::class, 'feedback']);
    Route::get('/notices', [StudentController::class, 'notices']);
    Route::post('/notices/read', [StudentController::class, 'readNotices']);

    // projects
    Route::put('/projects/{courseId}/marks/{roll}', [ProjectController::class, 'marks']);
    Route::put('/projects/{courseId}/github', [ProjectController::class, 'github']);
    Route::post('/projects/{courseId}/documents', [ProjectController::class, 'upload']);
    Route::get('/projects/documents/{id}/link', [ProjectController::class, 'link'])->whereNumber('id');
});
