<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\UserSettingController;
use App\Http\Controllers\Api\UserManagementController;
use App\Http\Controllers\Api\ItemsController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\IncomingTransactionController;
use App\Http\Controllers\Api\OutgoingTransactionController;
use App\Http\Controllers\Api\ActivityLogController;
use App\Http\Controllers\Api\DashboardController;

Route::get('/ping', fn() => response()->json(['pong' => true]));

// Auth routes (CSRF cookie endpoint disediakan oleh Sanctum package /sanctum/csrf-cookie)
Route::post('/login', [AuthController::class,'login']);
// Route::post('/logout', [AuthController::class,'logout'])->middleware('auth:sanctum');


Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [UserSettingController::class, 'me']); // optional if AuthController already has me
    Route::put('/user', [UserSettingController::class, 'update']); // update profile (name, email, phone)
    Route::put('/user/password', [UserSettingController::class, 'updatePassword']); // change password
    Route::post('/user/avatar', [UserSettingController::class, 'uploadAvatar']); // upload avatar
    Route::delete('/user/avatar', [UserSettingController::class, 'deleteAvatar']); // delete avatar
    Route::post('/logout', [AuthController::class,'logout']);

    Route::get('/categories', [CategoryController::class, 'index']);
    
    // incoming page
    Route::get('/incoming-transactions/export-file', [IncomingTransactionController::class, 'export']);
    Route::get('/incoming-transactions', [IncomingTransactionController::class, 'index']);
    Route::get('/incoming-transactions/{id}', [IncomingTransactionController::class, 'show']);
    Route::post('/incoming-transactions', [IncomingTransactionController::class, 'store']);
    Route::put('/incoming-transactions/{id}', [IncomingTransactionController::class, 'update']);
    Route::patch('/incoming-transactions/{id}', [IncomingTransactionController::class, 'update']);
    Route::delete('/incoming-transactions/{id}', [IncomingTransactionController::class, 'destroy']);

    // outgoing page
    Route::get('/outgoing-transactions/export', [OutgoingTransactionController::class, 'export']);
    Route::get('/outgoing-transactions', [OutgoingTransactionController::class, 'index']);
    Route::get('/outgoing-transactions/{id}', [OutgoingTransactionController::class, 'show']);
    Route::post('/outgoing-transactions', [OutgoingTransactionController::class, 'store']);
    Route::put('/outgoing-transactions/{id}', [OutgoingTransactionController::class, 'update']);
    Route::patch('/outgoing-transactions/{id}', [OutgoingTransactionController::class, 'update']);
    Route::delete('/outgoing-transactions/{id}', [OutgoingTransactionController::class, 'destroy']);
    
    // dashboard page
    Route::get('/dashboard/summary', [DashboardController::class, 'summary']);
    Route::get('/transactions/recent', [DashboardController::class, 'recent']);
    Route::get('/transactions/chart', [DashboardController::class, 'chart']);
    Route::get('/transactions/stock-distribution', [DashboardController::class, 'stockDistribution']);
    Route::get('/items/low-stock', [DashboardController::class, 'lowStock']);
});

Route::middleware(['auth:sanctum', 'role:admin'])->prefix('users')->group(function () {
    Route::get('/get-users', [UserManagementController::class, 'index']);        // GET /api/users
    Route::get('/show-users/{user}', [UserManagementController::class, 'show']);   // GET /api/users/{id}
    Route::post('/create-users', [UserManagementController::class, 'store']);       // POST /api/users
    Route::put('/update-users/{user}', [UserManagementController::class, 'update']); // PUT /api/users/{id}
    Route::delete('/delete-users/{user}', [UserManagementController::class, 'destroy']); // DELETE /api/users/{id}

    Route::get('/activity-logs', [ActivityLogController::class, 'index']);
});

Route::middleware('auth:sanctum')->prefix('items')->group(function () {
    Route::get('/', [ItemsController::class, 'index']);       // GET  /api/items
    Route::post('/', [ItemsController::class, 'store']);      // POST /api/items
    Route::get('/{item}', [ItemsController::class, 'show']);  // GET  /api/items/{item}
    Route::put('/{item}', [ItemsController::class, 'update']); // PUT  /api/items/{item}
    Route::delete('/attachments/{attachment}', [ItemsController::class, 'destroyAttachment']); // DELETE /api/items/attachments/{attachment}
    Route::delete('/{item}', [ItemsController::class, 'destroy']); // DELETE /api/items/{item}
});