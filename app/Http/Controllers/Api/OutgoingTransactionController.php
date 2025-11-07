<?php

namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use App\Models\OutgoingTransaction;
use App\Models\OutgoingAttachment;
use App\Models\Items;
use Carbon\Carbon;
use Maatwebsite\Excel\Facades\Excel;
use App\Exports\OutgoingTransactionsExport;
use App\Services\ActivityLogger;

class OutgoingTransactionController extends Controller {
    public function index(Request $request) 
    {
        $perPage = $request->get('per_page', 25);
        $q = OutgoingTransaction::with(['item','attachments','creator'])->orderBy('date','desc');

        if ($request->filled('year')) $q->whereYear('date', $request->year);
        if ($request->filled('item_id')) $q->where('item_id', $request->item_id);
        if ($request->filled('search')) {
            $s = $request->search;
            $q->where(function($wr) use ($s) {
                $wr->where('out_code','like',"%{$s}%")
                   ->orWhere('notes','like',"%{$s}%");
            });
        }

        return response()->json($q->paginate($perPage));
    }

    public function store(Request $request) 
    {
        $request->validate([
            'out_code' => 'nullable|string',
            'date' => 'required|date',
            'item_id' => 'required|integer|exists:items,id',
            'out_quantity' => 'required|integer|min:1',
            'notes' => 'nullable|string',
            'attachments.*' => 'file|mimes:jpg,jpeg,png,gif,pdf|max:8192',
        ]);

        return DB::transaction(function() use ($request) {
            $date = Carbon::parse($request->date);

            $item = Items::find($request->item_id);
            if (!$item) return response()->json(['message' => 'Item not found'], 404);
            if ($item->item_quantity < $request->out_quantity) {
                return response()->json(['message' => 'Insufficient stock'], 422);
            }

            $tx = OutgoingTransaction::create([
                'out_code' => $request->out_code,
                'date' => $date,
                'item_id' => $request->item_id,
                'out_quantity' => $request->out_quantity,
                'notes' => $request->notes,
                'created_by' => auth()->id(),
            ]);

            $createdAttachments = [];
            if ($request->hasFile('attachments')) {
                foreach ($request->file('attachments') as $file) {
                    $path = $file->store('outgoing_attachments', 'public');
                    $att = OutgoingAttachment::create([
                        'outgoing_transaction_id' => $tx->id,
                        'file_name' => $file->getClientOriginalName(),
                        'file_path' => $path,
                        'mime_type' => $file->getClientMimeType(),
                        'size' => $file->getSize(),
                        'uploaded_at' => now(),
                    ]);
                    $createdAttachments[] = ['id' => $att->id, 'file_name' => $att->file_name];
                }
            }

            // decrement stock
            $item->decrement('item_quantity', $request->out_quantity);

            $tx->load('item','attachments','creator');
            $txData = $tx->toArray();
            $txData['attachments'] = array_map(function($a) {
                return array_merge($a, ['url' => Storage::disk('public')->url($a['file_path'])]);
            }, $txData['attachments']);

            // LOG: Created outgoing transaction
            ActivityLogger::log(
                "Created outgoing transaction " . ($tx->out_code ?? $tx->id),
                auth()->user(),
                [
                    'category' => 'outgoing',
                    'transaction_id' => $tx->id,
                    'transaction_code' => $tx->out_code,
                    'item_id' => $tx->item_id,
                    'item_name' => $tx->item->item_name ?? null,
                    'quantity' => $tx->out_quantity,
                    'attachments_created' => count($createdAttachments),
                ],
                $request->ip(),
                'outgoing'
            );

            return response()->json(['success' => true, 'data' => $txData], 201);
        });
    }

    public function update(Request $request, $id)
    {
        $request->validate([
            'out_code' => 'nullable|string',
            'date' => 'required|date',
            'item_id' => 'required|exists:items,id',
            'out_quantity' => 'required|integer|min:1',
            'notes' => 'nullable|string',
            'attachments_new.*' => 'file|mimes:jpg,jpeg,png,gif,pdf|max:8192',
            'attachments_removed' => 'nullable|array',
            'attachments_removed.*' => 'integer',
        ]);

        $tx = OutgoingTransaction::with('attachments','item')->findOrFail($id);

        DB::beginTransaction();
        try {
            $oldQty = (int)($tx->out_quantity ?? 0);
            $oldItemId = (int)$tx->item_id;
            $newQty = (int)$request->input('out_quantity', $oldQty);
            $newItemId = (int)$request->input('item_id', $oldItemId);

            // stock adjustments (same logic as you had)
            if ($oldItemId !== $newItemId) {
                $oldItem = Items::find($oldItemId);
                if ($oldItem) {
                    $oldItem->increment('item_quantity', $oldQty);
                }

                $newItem = Items::find($newItemId);
                if (!$newItem) throw new \Exception("Target item not found.");
                if (($newItem->item_quantity ?? 0) < $newQty) throw new \Exception("Not enough stock for the selected new item.");
                $newItem->decrement('item_quantity', $newQty);
            } else {
                $diff = $newQty - $oldQty;
                $item = Items::find($oldItemId);
                if (!$item) throw new \Exception("Item record not found.");
                if ($diff > 0) {
                    if (($item->item_quantity ?? 0) < $diff) throw new \Exception("Not enough stock to increase outgoing quantity.");
                    $item->decrement('item_quantity', $diff);
                } elseif ($diff < 0) {
                    $item->increment('item_quantity', abs($diff));
                }
            }

            // snapshot before for change summary
            $before = $tx->only(['id','out_code','date','item_id','out_quantity','notes']);

            // update tx fields
            $tx->out_code = $request->input('out_code', $tx->out_code);
            $tx->date = Carbon::parse($request->input('date'));
            $tx->item_id = $newItemId;
            $tx->out_quantity = $newQty;
            $tx->notes = $request->input('notes', $tx->notes);
            $tx->save();

            // removed attachments
            $deletedAttachmentsInfo = [];
            $removed = $request->input('attachments_removed', []);
            if (is_array($removed) && count($removed)) {
                $toRemove = OutgoingAttachment::whereIn('id', $removed)->where('outgoing_transaction_id', $tx->id)->get();
                foreach ($toRemove as $att) {
                    if ($att->file_path && Storage::disk('public')->exists($att->file_path)) {
                        Storage::disk('public')->delete($att->file_path);
                    }
                    $deletedAttachmentsInfo[] = ['id' => $att->id, 'file_name' => $att->file_name ?? null];
                    $att->delete();
                }
            }

            // new attachments
            $addedAttachmentsInfo = [];
            if ($request->hasFile('attachments_new')) {
                foreach ($request->file('attachments_new') as $file) {
                    $path = $file->store('attachments/outgoing', 'public');
                    $att = OutgoingAttachment::create([
                        'outgoing_transaction_id' => $tx->id,
                        'file_name' => $file->getClientOriginalName(),
                        'file_path' => $path,
                        'mime_type' => $file->getClientMimeType(),
                        'size' => $file->getSize(),
                        'uploaded_at' => now(),
                    ]);
                    $addedAttachmentsInfo[] = ['id' => $att->id, 'file_name' => $att->file_name];
                }
            }

            DB::commit();

            // reload
            $tx->load('attachments','item','creator');
            $txData = $tx->toArray();
            $txData['attachments'] = array_map(function($a) {
                $a['url'] = $a['file_path'] ? Storage::disk('public')->url($a['file_path']) : null;
                return $a;
            }, $txData['attachments']);

            // compute changes
            $after = $tx->only(['id','out_code','date','item_id','out_quantity','notes']);
            $changes = [];
            foreach ($after as $k => $v) {
                $beforeVal = isset($before[$k]) ? (string) $before[$k] : null;
                $afterVal = isset($v) ? (string) $v : null;
                if ($beforeVal !== $afterVal) {
                    $changes[$k] = ['before' => $before[$k] ?? null, 'after' => $v];
                }
            }

            // LOG: Updated outgoing transaction
            ActivityLogger::log(
                "Updated outgoing transaction " . ($tx->out_code ?? $tx->id),
                auth()->user(),
                [
                    'category' => 'outgoing',
                    'transaction_id' => $tx->id,
                    'transaction_code' => $tx->out_code,
                    'changes' => $changes,
                    'attachments_deleted' => $deletedAttachmentsInfo,
                    'attachments_added' => $addedAttachmentsInfo,
                ],
                request()->ip(),
                'outgoing'
            );

            return response()->json(['message'=>'Updated','data'=>$txData]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function destroy($id)
    {
        $tx = OutgoingTransaction::with('attachments','item')->findOrFail($id);

        DB::beginTransaction();
        try {
            $outQty = (int)($tx->out_quantity ?? 0);
            // restore item stock using item_quantity
            if ($tx->item) {
                $tx->item->increment('item_quantity', $outQty);
            }

            $attachmentsInfo = $tx->attachments->map(fn($a)=>['id'=>$a->id,'file_name'=>$a->file_name])->toArray();
            foreach ($tx->attachments as $att) {
                if ($att->file_path && Storage::disk('public')->exists($att->file_path)) {
                    Storage::disk('public')->delete($att->file_path);
                }
                $att->delete();
            }

            $txInfo = [
                'id' => $tx->id,
                'code' => $tx->out_code,
                'item_id' => $tx->item_id,
                'quantity' => $outQty,
            ];

            $tx->delete();

            DB::commit();

            // LOG: Deleted outgoing transaction
            ActivityLogger::log(
                "Deleted outgoing transaction " . ($txInfo['code'] ?? $txInfo['id']),
                auth()->user(),
                [
                    'category' => 'outgoing',
                    'transaction' => $txInfo,
                    'attachments_deleted' => $attachmentsInfo,
                ],
                request()->ip(),
                'outgoing'
            );

            return response()->json(['message' => 'Deleted']);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function export(Request $request)
    {
        $request->validate([
            'year' => 'nullable|integer',
            'month' => 'nullable|integer|between:1,12',
            'item_id' => 'nullable|integer|exists:items,id',
            'q' => 'nullable|string',
        ]);

        // build query (same logic as index)
        $q = OutgoingTransaction::with(['item','attachments','creator'])->orderBy('date','desc');

        if ($request->filled('year')) {
            $q->whereYear('date', $request->year);
        }
        if ($request->filled('month')) {
            $q->whereMonth('date', $request->month);
        }
        if ($request->filled('item_id')) {
            $q->where('item_id', $request->item_id);
        }
        if ($request->filled('q')) {
            $s = $request->q;
            $q->where(function($wr) use ($s) {
                $wr->where('out_code','like',"%{$s}%")
                ->orWhere('notes','like',"%{$s}%");
            });
        }

        $transactions = $q->get();

        // summary rows
        $yearLabel = $request->year ? $request->year : 'All';
        $monthLabel = $request->month ? Carbon::createFromDate($request->year ?? now()->year, $request->month, 1)->format('F') : 'All';

        $generatedAt = Carbon::now('Asia/Jakarta')->format('d-m-Y H:i:s');

        $summaryRows = [
            ['Title', 'Outgoing Transactions Report'],
            ['Year', $yearLabel],
            ['Month', $monthLabel],
            ['Jumlah Transaksi', $transactions->count()],
            ['Generated By', auth()->user() ? (auth()->user()->name . ' - ' . (auth()->user()->role ?? '')) : 'System'],
            ['Generated At', $generatedAt],
        ];

        // data rows
        $dataRows = [];
        $header = ['No', 'Transaction Code', 'Date', 'Time', 'Item SKU', 'Item Name', 'Outgoing Quantity', 'Notes', 'Created By', 'Attachments'];
        $dataRows[] = $header;

        $i = 0;
        foreach ($transactions as $tx) {
            $i++;
            $date = $tx->date ? Carbon::parse($tx->date)->format('d-m-Y') : '';
            $time = $tx->date ? Carbon::parse($tx->date)->format('H:i') : '';
            $code = $tx->out_code ?? $tx->code ?? $tx->id;
            $itemSku = $tx->item->sku ?? ($tx->item_sku ?? '');
            $itemName = $tx->item->item_name ?? ($tx->item->name ?? '');
            $qty = $tx->out_quantity ?? $tx->quantity ?? '';
            $notes = $tx->notes ?? '';
            $createdBy = $tx->creator ? ($tx->creator->name . ' - ' . ($tx->creator->role ?? '')) : ($tx->created_by_name ?? '');
            $attNames = collect($tx->attachments)->map(function($a) {
                return $a['file_name'] ?? ($a['file_path'] ? basename($a['file_path']) : ($a['name'] ?? ''));
            })->filter()->all();
            $attachmentsCell = implode(', ', $attNames);

            $dataRows[] = [
                $i,
                $code,
                $date,
                $time,
                $itemSku,
                $itemName,
                $qty,
                $notes,
                $createdBy,
                $attachmentsCell,
            ];
        }

        $filename = 'outgoing-report-' . ($request->year ? $request->year : now()->year) . '-' . now()->format('Ymd_His') . '.xlsx';

        $export = new OutgoingTransactionsExport($summaryRows, $dataRows, 'Outgoing Transactions Report');

        // LOG: Export outgoing
        ActivityLogger::log(
            "Exported outgoing transactions report",
            auth()->user(),
            [
                'category' => 'outgoing',
                'filters' => [
                    'year' => $request->year ?? null,
                    'month' => $request->month ?? null,
                    'item_id' => $request->item_id ?? null,
                    'q' => $request->q ?? null,
                ],
                'result_count' => $transactions->count(),
                'filename' => $filename,
            ],
            $request->ip(),
            'outgoing'
        );

        return Excel::download($export, $filename);
    }
}

