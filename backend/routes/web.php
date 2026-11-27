<?php

use App\Http\Controllers\Api\ProjectController;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->json(['app' => 'OBEtrack API', 'docs' => 'See backend/README.md']));

// Project reports open through a short-lived signed link (see ProjectController::link).
Route::get('/project-docs/{doc}', [ProjectController::class, 'download'])->name('project-docs.download')->middleware('signed')->whereNumber('doc');
