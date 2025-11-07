<?php
namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\ActivityLog;

class ActivityLogController extends Controller
{
    public function index(Request $request)
    {
        $perPage = (int) $request->get('per_page', 10);
        $q = ActivityLog::query();

        // search (activity, user, ip)
        if ($request->filled('search')) {
            $s = strtolower($request->search);
            $q->where(function($wr) use ($s) {
                $wr->whereRaw('LOWER(activity) LIKE ?', ["%{$s}%"])
                ->orWhereRaw('LOWER(user_name) LIKE ?', ["%{$s}%"])
                ->orWhereRaw('LOWER(role) LIKE ?', ["%{$s}%"])
                ->orWhereRaw('LOWER(ip) LIKE ?', ["%{$s}%"]);
            });
        }

        // date range (from / to as ISO dates)
        if ($request->filled('from')) {
            $q->where('timestamp', '>=', $request->from);
        }
        if ($request->filled('to')) {
            $q->where('timestamp', '<=', $request->to);
        }

        // filter by role or user_id
        if ($request->filled('role')) {
            $q->where('role', $request->role);
        }
        if ($request->filled('user_id')) {
            $q->where('user_id', $request->user_id);
        }

        // category shortcut (preferred: use column 'category'; fallback: search activity text)
        if ($request->filled('category')) {
            $cat = strtolower($request->category);
            $q->where(function($sub) use ($cat) {
                // prefer exact match on category column
                $sub->whereRaw('LOWER(category) = ?', [$cat])
                    // fallback to searching keywords in activity text (case-insensitive)
                    ->orWhereRaw('LOWER(activity) LIKE ?', ["%{$cat}%"]);
            });
        }

        $q->orderBy('timestamp','desc');

        return response()->json($q->paginate($perPage));
    }

}
