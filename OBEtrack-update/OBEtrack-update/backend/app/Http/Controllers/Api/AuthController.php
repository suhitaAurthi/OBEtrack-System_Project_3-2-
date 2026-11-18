<?php

namespace App\Http\Controllers\Api;

use App\Models\PushToken;
use App\Models\Setting;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

class AuthController extends ApiController
{
    private const ROLES = ['admin' => 'admin', 'coordinator' => 'coordinator', 'teacher' => 'teacher', 'student' => 'student'];

    // POST /api/login { role, username, password, device? }
    public function login(Request $r)
    {
        $data = $r->validate([
            'role' => 'required|string',
            'username' => 'required|string|max:64',
            'password' => 'required|string|max:128',
            'device' => 'nullable|string|max:80',
        ]);
        $role = self::ROLES[strtolower($data['role'])] ?? null;
        if (! $role) return response()->json(['message' => 'Unknown role.'], 422);

        $key = 'login:' . strtolower($data['username']) . '|' . $r->ip();
        if (RateLimiter::tooManyAttempts($key, 8)) {
            return response()->json(['message' => 'Too many attempts. Try again in a minute.'], 429);
        }
        $user = User::where('username', strtolower(trim($data['username'])))->where('role', $role)->first();
        if (! $user || ! Hash::check($data['password'], $user->password)) {
            RateLimiter::hit($key, 60);
            return response()->json(['message' => $role === 'student' ? 'Use your 7-digit roll as the username.' : 'Incorrect username or password for this role.'], 401);
        }
        RateLimiter::clear($key);
        if ($role === 'coordinator' && ! Setting::get('coordinator_id')) {
            return response()->json(['message' => 'The head of the department has not picked a course coordinator yet.'], 409);
        }
        $token = $user->createToken($data['device'] ?? 'app')->plainTextToken;
        return response()->json(['token' => $token, 'user' => $this->userPayload($user)]);
    }

    // GET /api/me
    public function me(Request $r)
    {
        return response()->json(['user' => $this->userPayload($r->user())]);
    }

    // POST /api/logout — also forgets this phone for push notifications.
    public function logout(Request $r)
    {
        if ($r->filled('pushToken')) PushToken::where('user_id', $r->user()->id)->where('token', $r->input('pushToken'))->delete();
        $r->user()->currentAccessToken()?->delete();
        return response()->json(['ok' => true]);
    }

    // POST /api/push-tokens { token } — an Expo push token of this phone.
    public function pushToken(Request $r)
    {
        $data = $r->validate(['token' => ['required', 'string', 'max:200', 'regex:/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_\-]+\]$/']]);
        PushToken::updateOrCreate(['token' => $data['token']], ['user_id' => $r->user()->id]);
        return response()->json(['ok' => true]);
    }

    private function userPayload(User $u): array
    {
        $teacherId = $u->role === 'coordinator' ? Setting::get('coordinator_id') : $u->teacher_id;
        return [
            'id' => $u->id,
            'role' => $u->role,
            'name' => $u->role === 'coordinator' ? optional(Teacher::find($teacherId))->name ?? 'Coordinator' : $u->name,
            'teacherId' => $teacherId,
            'roll' => $u->roll,
        ];
    }
}
