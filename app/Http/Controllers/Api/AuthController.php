<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use App\Services\ActivityLogger;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $data = $request->validate([
            'email' => 'required|email',
            'password' => 'required|string'
        ]);

        if (!Auth::attempt($data)) {
            // optional: log failed login attempts with caution (do not store password)
            ActivityLogger::log("Failed login attempt", null, [
                'category' => 'users',
                'email' => $request->email,
                'note' => 'invalid credentials'
            ], $request->ip(), 'users');

            return response()->json(['message' => 'Invalid credentials'], 422);
        }

        $request->session()->regenerate();

        // successful login
        ActivityLogger::log("User login", auth()->user(), [
            'category' => 'users',
            'user_id' => auth()->id(),
            'email' => $request->email,
        ], $request->ip(), 'users');

        return response()->json([
            'message' => 'Authenticated',
            'user' => Auth::user()
        ]);
    }
    
    public function logout(Request $request)
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        ActivityLogger::log("User logout", $user);

        return response()->json(['message' => 'Logged out']);
    }

    // public function me(Request $request)
    // {
    //     return response()->json($request->user());
    // }
}
