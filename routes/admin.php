<?php

use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Admin Routes
|--------------------------------------------------------------------------
*/

Route::middleware(['auth', 'can:administer,\App\Models\User'])->group(function () {
    Route::resource('users', UserController::class)->except(['show']);
    Route::get('/users/{user}/delete', [UserController::class, 'delete'])->name('users.delete');
});
