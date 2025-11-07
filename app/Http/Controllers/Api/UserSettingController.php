<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\Storage;
use App\Services\ActivityLogger;

class UserSettingController extends Controller
{
    public function me(Request $request)
    {
        return response()->json($request->user());
    }

    public function update(Request $request)
    {
        $user = $request->user();

        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => ['required','email','max:255', Rule::unique('users')->ignore($user->id)],
            'phone' => 'nullable|string|max:30',
        ]);

        // snapshot before update for audit
        $before = $user->only(['id','name','email','phone']);

        $user->fill($data);
        $user->save();

        // snapshot after
        $after = $user->only(['id','name','email','phone']);

        // compute lightweight change summary
        $changes = [];
        foreach ($after as $k => $v) {
            $beforeVal = isset($before[$k]) ? (string) $before[$k] : null;
            $afterVal = isset($v) ? (string) $v : null;
            if ($beforeVal !== $afterVal) {
                $changes[$k] = ['before' => $before[$k] ?? null, 'after' => $v];
            }
        }

        // Log profile update
        ActivityLogger::log(
            "Updated profile",
            $user,
            [
                'category' => 'users',
                'target_user_id' => $user->id,
                'changes' => $changes,
                'performed_by' => auth()->id(),
            ],
            $request->ip(),
            'users'
        );

        return response()->json(['message' => 'Profile updated', 'user' => $user]);
    }

    public function updatePassword(Request $request)
    {
        $user = $request->user();

        $data = $request->validate([
            'current_password' => 'nullable|string',
            'password' => 'required|string|min:6|confirmed', // expects password_confirmation field
        ]);

        // Optional: require current password — if provided, validate it
        if (!empty($data['current_password'])) {
            if (!Hash::check($data['current_password'], $user->password)) {
                // Log failed password change attempt (do NOT store passwords)
                ActivityLogger::log(
                    "Failed password change attempt - incorrect current password",
                    $user,
                    [
                        'category' => 'users',
                        'target_user_id' => $user->id,
                        'note' => 'current_password_incorrect'
                    ],
                    $request->ip(),
                    'users'
                );

                return response()->json(['message' => 'Current password is incorrect'], 422);
            }
        }

        $user->password = Hash::make($data['password']);
        $user->save();

        // Log successful password update (do NOT include password)
        ActivityLogger::log(
            "Updated password",
            $user,
            [
                'category' => 'users',
                'target_user_id' => $user->id,
                'note' => 'password_changed'
            ],
            $request->ip(),
            'users'
        );

        return response()->json(['message' => 'Password updated']);
    }

    public function uploadAvatar(Request $request)
    {
        $user = $request->user();

        $request->validate([
            'avatar' => 'required|file|image|max:2048' // max 2MB
        ]);

        $file = $request->file('avatar');

        // capture old avatar info for audit
        $oldAvatar = $user->avatar ?? null;

        // remove old avatar file if exists (we'll still record its name)
        if ($oldAvatar) {
            Storage::disk('public')->delete($oldAvatar);
        }

        $path = $file->store('avatars', 'public'); // stores in storage/app/public/avatars

        $user->avatar = $path;
        $user->save();

        // Log avatar upload/change
        ActivityLogger::log(
            "Updated avatar",
            $user,
            [
                'category' => 'users',
                'target_user_id' => $user->id,
                'avatar_before' => $oldAvatar ? basename($oldAvatar) : null,
                'avatar_after' => basename($path)
            ],
            $request->ip(),
            'users'
        );

        return response()->json(['message' => 'Avatar uploaded', 'avatar' => $path, 'user' => $user]);
    }

    public function deleteAvatar(Request $request)
    {
        $user = $request->user();

        if ($user->avatar) {
            $oldAvatar = $user->avatar;
            Storage::disk('public')->delete($oldAvatar);
            $user->avatar = null;
            $user->save();

            // Log avatar deletion
            ActivityLogger::log(
                "Deleted avatar",
                $user,
                [
                    'category' => 'users',
                    'target_user_id' => $user->id,
                    'avatar_deleted' => basename($oldAvatar)
                ],
                $request->ip(),
                'users'
            );
        }

        return response()->json(['message' => 'Avatar deleted', 'user' => $user]);
    }
}
