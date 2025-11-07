<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\Storage;
use App\Services\ActivityLogger;

class UserManagementController extends Controller
{
    public function index(Request $request)
    {
        $q = $request->query('q', null);
        $perPage = (int)$request->query('perPage', 10);

        $query = User::where('id', '!=', auth()->id()); // <-- exclude current user

        if ($q) {
            $query->where(function($sub) use ($q) {
                $sub->where('name','like',"%$q%")
                    ->orWhere('email','like',"%$q%")
                    ->orWhere('role','like',"%$q%");
            });
        }

        $result = $query->orderBy('created_at','desc')->paginate($perPage);

        return response()->json($result);
    }

    public function show(User $user)
    {
        return response()->json(['data' => $user]);
    }

    public function store(Request $request)
    {
        $payload = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email',
            'role' => ['required', Rule::in(['admin','manager','staff'])],
            'phone' => 'nullable|string|max:30',
            'password' => 'required|string|min:6',
            'status' => ['nullable', Rule::in(['active','inactive'])],
        ]);

        // handle avatar upload jika ada
        if ($request->hasFile('avatar')) {
            $file = $request->file('avatar');
            // simpan ke storage/app/public/avatars -> disk public
            $path = $file->store('avatars', 'public'); // returns "avatars/filename.ext"
            $payload['avatar'] = $path; // simpan string seperti "avatars/xxx.png"
        }

        $payload['password'] = Hash::make($payload['password']);
        // aktif/inaktif -> simpan field active bila model punya
        $payload['active'] = ($request->input('status') === 'active') ? 1 : 0;

        $user = User::create($payload);

        // Log user creation (do NOT store password)
        ActivityLogger::log(
            "Created user",
            auth()->user(),
            [
                'category' => 'users',
                'target_user_id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'performed_by' => auth()->id(),
            ],
            $request->ip(),
            'users'
        );

        return response()->json(['message' => 'User created', 'data' => $user], 201);
    }

    public function update(Request $request, User $user)
    {
        $payload = $request->validate([
            'name' => 'required|string|max:255',
            'email' => ['required','email', Rule::unique('users','email')->ignore($user->id)],
            'role' => ['required', Rule::in(['admin','manager','staff'])],
            'phone' => 'nullable|string|max:30',
            'password' => 'nullable|string|min:6',
            'status' => ['nullable', Rule::in(['active','inactive'])],
        ]);

        // snapshot before update for audit
        $before = $user->only(['id','name','email','role','phone','active','avatar']);

        if ($request->filled('password')) {
            $payload['password'] = Hash::make($request->input('password'));
        } else {
            unset($payload['password']);
        }

        // avatar handling
        if ($request->hasFile('avatar')) {
            $file = $request->file('avatar');
            $path = $file->store('avatars', 'public');
            if ($user->avatar) {
                Storage::disk('public')->delete($user->avatar);
            }
            $payload['avatar'] = $path;
        } elseif ($request->boolean('avatar_deleted') || $request->input('avatar_deleted') == '1') {
            if ($user->avatar) {
                Storage::disk('public')->delete($user->avatar);
            }
            $payload['avatar'] = null;
        }

        if ($request->has('status')) {
            $payload['active'] = ($request->input('status') === 'active') ? 1 : 0;
        }

        $user->update($payload);
        $user->refresh();

        // compute lightweight changes (exclude password value)
        $after = $user->only(['id','name','email','role','phone','active','avatar']);
        $changes = [];
        foreach ($after as $k => $v) {
            $beforeVal = isset($before[$k]) ? (string) $before[$k] : null;
            $afterVal = isset($v) ? (string) $v : null;
            if ($beforeVal !== $afterVal) {
                $changes[$k] = ['before' => $before[$k] ?? null, 'after' => $v];
            }
        }
        if ($request->filled('password')) {
            $changes['password'] = ['before' => '***', 'after' => '***', 'note' => 'password_changed'];
        }

        // Log update
        ActivityLogger::log(
            "Updated user",
            auth()->user(),
            [
                'category' => 'users',
                'target_user_id' => $user->id,
                'changes' => $changes,
                'performed_by' => auth()->id(),
            ],
            $request->ip(),
            'users'
        );

        return response()->json(['message' => 'User updated', 'data' => $user]);
    }

    public function destroy(User $user)
    {
        // optional: prevent deleting self
        if (auth()->id() === $user->id) {
            return response()->json(['message' => 'Cannot delete your own account'], 403);
        }

        $userInfo = $user->only(['id','name','email','role']);
        $user->delete();

        // Log deletion
        ActivityLogger::log(
            "Deleted user",
            auth()->user(),
            [
                'category' => 'users',
                'target_user' => $userInfo,
                'performed_by' => auth()->id(),
            ],
            request()->ip(),
            'users'
        );
        
        return response()->json(['message'=>'User deleted']);
    }
}
