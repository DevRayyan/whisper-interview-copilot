<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rules\Password;

class AuthController extends Controller
{
    /** @return array<string, mixed> */
    public static function userData(User $u): array
    {
        return [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'plan' => $u->plan,
            'resume' => $u->resume ?? '',
            'usage' => ['used' => $u->usedToday(), 'limit' => $u->dailyLimit()],
        ];
    }

    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'email' => ['required', 'email:rfc', 'max:150', 'unique:users,email'],
            'password' => ['required', Password::min(8)],
        ]);
        $user = User::create($data)->fresh();

        return response()->json(['token' => $user->createToken('web')->plainTextToken, 'user' => self::userData($user)], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'email'], 'password' => ['required', 'string']]);
        if (! Auth::attempt($data)) {
            return response()->json(['message' => 'That email or password is not right.'], 422);
        }
        $user = Auth::user();

        return response()->json(['token' => $user->createToken('web')->plainTextToken, 'user' => self::userData($user)]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['ok' => true]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => self::userData($request->user())]);
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:80'],
            'resume' => ['sometimes', 'nullable', 'string', 'max:'.config('whisper.max_resume_chars')],
        ]);
        $request->user()->update($data);

        return response()->json(['user' => self::userData($request->user()->fresh())]);
    }
}
