<?php
namespace App\Services;

use App\Models\ActivityLog;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Request;

class ActivityLogger
{
    public static function log(string $message, $user = null, $meta = null, $ip = null, $category = null)
    {
        $u = $user ?? Auth::user();
        $userId = $u ? ($u->id ?? null) : null;
        $userName = $u ? ($u->name ?? $u->username ?? $u->email ?? null) : null;
        $role = $u ? ($u->role ?? null) : null;

        // normalize meta
        $metaArr = is_array($meta) ? $meta : ($meta ? ['note' => (string)$meta] : []);

        // prefer explicit param $category, else meta['category'], else infer from message
        if ($category) {
            $metaArr['category'] = $category;
        } elseif (!empty($metaArr['category'])) {
            // keep
        } else {
            $msg = strtolower($message);
            if (str_contains($msg, 'incoming') || str_contains($msg, 'receive') || str_contains($msg, 'received')) {
                $metaArr['category'] = 'incoming';
            } elseif (str_contains($msg, 'outgoing') || str_contains($msg, 'issued') || str_contains($msg, 'sent')) {
                $metaArr['category'] = 'outgoing';
            } elseif (str_contains($msg, 'item') || str_contains($msg, 'sku')) {
                $metaArr['category'] = 'items';
            } elseif (str_contains($msg, 'login') || str_contains($msg, 'user') || str_contains($msg, 'profile')) {
                $metaArr['category'] = 'users';
            } else {
                $metaArr['category'] = 'other';
            }
        }

        // enrich meta
        try {
            $req = Request::instance();
            $metaArr['route'] = optional($req->route())->getName() ?? $req->path();
            $metaArr['method'] = $req->method();
        } catch (\Throwable $e) {}

        $log = ActivityLog::create([
            'timestamp' => now(),
            'user_id' => $userId,
            'user_name' => $userName,
            'role' => $role,
            'activity' => $message,
            'ip' => $ip ?? request()->ip(),
            'meta' => $metaArr,
            'category' => $metaArr['category'] ?? null,
        ]);

        return $log;
    }
}
