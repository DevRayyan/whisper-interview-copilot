<?php

use Illuminate\Support\Facades\Route;

// The React app is built into public/spa. Every page address opens it (the app uses #/ routes).
Route::get('/{any?}', function () {
    $index = public_path('spa/index.html');
    abort_unless(is_file($index), 503, 'The app has not been built yet.');

    return response()->file($index, ['Cache-Control' => 'no-cache']);
})->where('any', '^(?!api/|spa/|up$).*$');
