<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Items;
use App\Models\IncomingTransaction;
use App\Models\OutgoingTransaction;
use Carbon\Carbon;
use Illuminate\Support\Facades\Storage;

class DashboardController extends Controller
{
    public function summary(Request $request)
    {
        $user = $request->user();
        $now = Carbon::now();

        // global numbers
        $totalItems = (int) Items::count();
        $totalStock = (int) Items::sum('item_quantity');

        // default: counts for entire organization
        $incomingQuery = IncomingTransaction::query();
        $outgoingQuery = OutgoingTransaction::query();

        // if user is staff: restrict incoming/outgoing to transactions created by this user
        if ($user && $user->role === 'staff') {
            $incomingQuery->where('created_by', $user->id);
            $outgoingQuery->where('created_by', $user->id);
        }
        // Count only transactions in current month
        $incomingThisMonth = (int) $incomingQuery->whereYear('date', $now->year)->whereMonth('date', $now->month)->count();
        $outgoingThisMonth = (int) $outgoingQuery->whereYear('date', $now->year)->whereMonth('date', $now->month)->count();

        return response()->json([
            'totalItems' => $totalItems,
            'totalStock' => $totalStock,
            'incomingThisMonth' => $incomingThisMonth,
            'outgoingThisMonth' => $outgoingThisMonth,
        ]);
    }

    public function recent(Request $request)
    {
        $user = $request->user();
        $limit = (int) $request->get('limit', 10);

        // base queries (eager load item & creator)
        $incomingQ = IncomingTransaction::with(['item','creator']);
        $outgoingQ = OutgoingTransaction::with(['item','creator']);

        // restrict to user's own transactions for staff
        if ($user && $user->role === 'staff') {
            $incomingQ->where('created_by', $user->id);
            $outgoingQ->where('created_by', $user->id);
        }

        // fetch (we'll limit after merging)
        $incoming = $incomingQ->get()->map(function($t) {
            return [
                'id' => 'incoming-'.$t->id, // unique id string
                'numeric_id' => $t->id,
                'date' => optional($t->date)->toISOString() ?? $t->created_at->toISOString(),
                'itemSku' => $t->item->sku ?? ($t->item_sku ?? null),
                'itemName' => $t->item->item_name ?? ($t->item_name ?? null),
                'type' => 'incoming',
                'quantity' => $t->in_quantity,
                'transaction_code' => $t->in_code ?? null,
                'creator' => $t->creator ? ['id'=>$t->creator->id,'name'=>$t->creator->name,'role'=>$t->creator->role ?? null] : null,
                // include raw model if needed (avoid big objects)
            ];
        });

        $outgoing = $outgoingQ->get()->map(function($t) {
            return [
                'id' => 'outgoing-'.$t->id,
                'numeric_id' => $t->id,
                'date' => optional($t->date)->toISOString() ?? $t->created_at->toISOString(),
                'itemSku' => $t->item->sku ?? ($t->item_sku ?? null),
                'itemName' => $t->item->item_name ?? ($t->item_name ?? null),
                'type' => 'outgoing',
                'quantity' => $t->out_quantity,
                'transaction_code' => $t->out_code ?? null,
                'creator' => $t->creator ? ['id'=>$t->creator->id,'name'=>$t->creator->name,'role'=>$t->creator->role ?? null] : null,
            ];
        });

        // merge, sort by date desc, take limit
        $merged = $incoming->concat($outgoing)
            ->sortByDesc(function($row){
                return Carbon::parse($row['date'])->getTimestamp();
            })
            ->values()
            ->take($limit)
            ->all();

        return response()->json(['data' => $merged]);
    }

    public function chart(Request $request)
    {
        $user = $request->user();
        $year = $request->query('year'); // optional

        // collect available years from both tables
        $yearsIncoming = IncomingTransaction::selectRaw('DISTINCT YEAR(`date`) as year')->pluck('year')->filter()->all();
        $yearsOutgoing = OutgoingTransaction::selectRaw('DISTINCT YEAR(`date`) as year')->pluck('year')->filter()->all();

        $years = collect(array_merge($yearsIncoming, $yearsOutgoing))->unique()->sort()->values()->all();

        // determine default year: latest available, otherwise current year
        $defaultYear = $year ? (int)$year : (!empty($years) ? (int)end($years) : (int)Carbon::now()->year);
        $targetYear = (int) $defaultYear;

        // base queries (eager load item, maybe creator)
        $incomingQ = IncomingTransaction::with(['item','creator'])->whereYear('date', $targetYear);
        $outgoingQ = OutgoingTransaction::with(['item','creator'])->whereYear('date', $targetYear);

        // if staff, restrict to own transactions
        if ($user && $user->role === 'staff') {
            $incomingQ->where('created_by', $user->id);
            $outgoingQ->where('created_by', $user->id);
        }

        $incoming = $incomingQ->get()->map(function($t) {
            return [
                'id' => 'incoming-'.$t->id,
                'numeric_id' => $t->id,
                'type' => 'incoming',
                'date' => optional($t->date)->toISOString() ?? optional($t->created_at)->toISOString(),
                'quantity' => (int) ($t->in_quantity ?? 0),
                'itemSku' => optional($t->item)->sku ?? null,
                'itemName' => optional($t->item)->item_name ?? null,
            ];
        });

        $outgoing = $outgoingQ->get()->map(function($t) {
            return [
                'id' => 'outgoing-'.$t->id,
                'numeric_id' => $t->id,
                'type' => 'outgoing',
                'date' => optional($t->date)->toISOString() ?? optional($t->created_at)->toISOString(),
                'quantity' => (int) ($t->out_quantity ?? 0),
                'itemSku' => optional($t->item)->sku ?? null,
                'itemName' => optional($t->item)->item_name ?? null,
            ];
        });

        // merge (we don't need to sort strictly here; frontend aggregates by month)
        $merged = $incoming->concat($outgoing)->values()->all();

        return response()->json([
            'years' => $years,
            'year' => $targetYear,
            'data' => $merged,
        ]);
    }
    
    public function stockDistribution(Request $request)
    {
        $user = $request->user();
        $year = (int) $request->query('year', Carbon::now()->year);
        $monthIndex = $request->query('month'); // expect 0..11 from frontend
        if ($monthIndex === null) {
            // default to current month
            $monthIndex = Carbon::now()->month - 1;
        }
        $monthIndex = (int) $monthIndex;
        $month = $monthIndex + 1; // convert to 1..12

        // compute end of selected month (UTC aware)
        $endOfMonth = Carbon::create($year, $month, 1)->endOfMonth()->endOfDay();

        // 1) compute sums of incoming/outgoing *after* the selected month, grouped by item_id
        // so we can derive stock_at_month = current_stock - netAfter
        $incomingAfter = IncomingTransaction::selectRaw('item_id, COALESCE(SUM(in_quantity),0) as s')
            ->where('date', '>', $endOfMonth)
            ->groupBy('item_id')
            ->pluck('s', 'item_id') // returns [item_id => sum]
            ->toArray();

        $outgoingAfter = OutgoingTransaction::selectRaw('item_id, COALESCE(SUM(out_quantity),0) as s')
            ->where('date', '>', $endOfMonth)
            ->groupBy('item_id')
            ->pluck('s', 'item_id')
            ->toArray();

        // 2) load items with category (eager) ; optionally restrict by user role? 
        // (stock distribution is global; if you want staff-specific, filter items by created_by etc.)
        $items = Items::with('category')->get(['id','item_name','item_quantity','category_id']);

        // 3) compute stock_at_month per item
        $categoryTotals = []; // category_name => totalQuantity
        foreach ($items as $item) {
            $currentStock = (int) ($item->item_quantity ?? 0);

            $inAfter = isset($incomingAfter[$item->id]) ? (int)$incomingAfter[$item->id] : 0;
            $outAfter = isset($outgoingAfter[$item->id]) ? (int)$outgoingAfter[$item->id] : 0;

            // net after = incomingAfter - outgoingAfter
            $netAfter = $inAfter - $outAfter;

            // stock at selected month = currentStock - netAfter
            $stockAtMonth = $currentStock - $netAfter;

            // don't allow negative stock in distribution
            if ($stockAtMonth < 0) $stockAtMonth = 0;

            // category name
            $catName = $item->category ? ($item->category->category_name ?? 'Others') : 'Others';

            if (!isset($categoryTotals[$catName])) $categoryTotals[$catName] = 0;
            $categoryTotals[$catName] += $stockAtMonth;
        }

        // 4) build distribution array with percent
        $total = array_sum($categoryTotals);
        $distribution = [];
        foreach ($categoryTotals as $cat => $val) {
            $percent = $total > 0 ? ($val / $total) * 100 : 0;
            $distribution[] = [
                'category' => $cat,
                'value' => (int)$val,
                'percent' => $percent,
            ];
        }

        // optionally sort distribution by value desc
        usort($distribution, function($a,$b){ return $b['value'] <=> $a['value']; });

        return response()->json([
            'total' => (int)$total,
            'distribution' => $distribution,
            'year' => $year,
            'monthIndex' => $monthIndex,
        ]);
    }

    public function lowStock(Request $request)
    {
        $threshold = (int) $request->query('threshold', 5);
        $limit = (int) $request->query('limit', 6);
        $sortAsc = $request->query('sortAsc', 'true') === 'true';

        // build query: items with quantity <= threshold
        $q = Items::with('category')
            ->where('item_quantity', '<=', $threshold);

        $q = $q->orderBy('item_quantity', $sortAsc ? 'asc' : 'desc')
            ->limit($limit);

        $items = $q->get();

        // map to a lightweight shape frontend expects
        $data = $items->map(function($i) {
            return [
                'id' => $i->id,
                'name' => $i->item_name,
                'sku' => $i->sku,
                'brand' => $i->item_brand,
                'quantity' => (int) ($i->item_quantity ?? 0),
                'category_id' => $i->category_id,
                'category' => $i->category?->category_name ?? null,
                'category_code' => $i->category?->category_code ?? null,
                'category_icon' => $i->category ? ($i->category->icon_url ?? ($i->category->category_icon ? Storage::disk('public')->url($i->category->category_icon) : null)) : null,
            ];
        });

        return response()->json(['data' => $data]);
    }
}
