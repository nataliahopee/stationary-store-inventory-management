<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreIncomingTransactionRequest;
use App\Models\IncomingTransaction;
use App\Models\IncomingAttachment;
use App\Models\Items;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;
use App\Exports\IncomingTransactionsExport;
use Maatwebsite\Excel\Facades\Excel;
use App\Services\ActivityLogger;


class IncomingTransactionController extends Controller
{
    public function index(Request $request)
    {
        $perPage = $request->get('per_page', 25);

        $q = IncomingTransaction::with(['item','attachments','creator'])->orderBy('date','desc');

        if ($request->filled('year')) {
            $q->whereYear('date', $request->year);
        }
        if ($request->filled('item_id')) {
            $q->where('item_id', $request->item_id);
        }
        if ($request->filled('search')) {
            $s = $request->search;
            $q->where(function($wr) use ($s) {
                $wr->where('in_code','like',"%{$s}%")
                   ->orWhere('supplier','like',"%{$s}%")
                   ->orWhere('notes','like',"%{$s}%");
            });
        }

        return response()->json($q->paginate($perPage));
    }

    public function store(StoreIncomingTransactionRequest $request)
    {
        return DB::transaction(function() use ($request) {
            // parse date (ke Carbon) - support berbagai timezone input
            $date = Carbon::parse($request->date);

            $tx = IncomingTransaction::create([
                'in_code' => $request->in_code,
                'date' => $date,
                'item_id' => $request->item_id,
                'in_quantity' => $request->in_quantity,
                'supplier' => $request->supplier,
                'notes' => $request->notes,
                'created_by' => auth()->id(),
            ]);

            $createdAttachments = [];
            if ($request->hasFile('attachments')) {
                foreach ($request->file('attachments') as $file) {
                    $path = $file->store('incoming_attachments', 'public');
                    $att = IncomingAttachment::create([
                        'incoming_transaction_id' => $tx->id,
                        'file_name' => $file->getClientOriginalName(),
                        'file_path' => $path,
                        'mime_type' => $file->getClientMimeType(),
                        'size' => $file->getSize(),
                        'uploaded_at' => now(),
                    ]);
                    $createdAttachments[] = ['id' => $att->id, 'file_name' => $att->file_name];
                }
            }

            // optional: update item stock
            $itemName = null;
            if ($tx->item_id && $tx->in_quantity) {
                $item = Items::find($tx->item_id);
                if ($item) {
                    $item->increment('item_quantity', $tx->in_quantity);
                    $itemName = $item->item_name ?? null;
                }
            }

            // prepare response
            $tx->load('item','attachments','creator');
            $txData = $tx->toArray();
            $txData['attachments'] = array_map(function($a){
                return [
                    'id' => $a['id'],
                    'file_name' => $a['file_name'] ?? $a['name'] ?? '',
                    'file_path' => $a['file_path'] ?? null,
                    'mime_type' => $a['mime_type'] ?? null,
                    'size' => $a['size'] ?? null,
                    'uploaded_at' => $a['uploaded_at'] ?? null,
                    'url' => Storage::disk('public')->url($a['file_path']),
                ];
            }, $txData['attachments']);

            // LOG: Created incoming transaction
            ActivityLogger::log(
                "Created incoming transaction " . ($tx->in_code ?? $tx->id),
                auth()->user(),
                [
                    'category' => 'incoming',
                    'transaction_id' => $tx->id,
                    'transaction_code' => $tx->in_code,
                    'item_id' => $tx->item_id,
                    'item_name' => $itemName,
                    'quantity' => $tx->in_quantity,
                    'supplier' => $tx->supplier,
                    'attachments_created' => count($createdAttachments),
                    'attachments' => array_slice($createdAttachments, 0, 5),
                ],
                $request->ip(),
                'incoming'
            );

            return response()->json(['success' => true, 'data' => $txData], 201);
        });
    }

    public function show($id)
    {
        $tx = IncomingTransaction::with('item','attachments','creator')->findOrFail($id);
        $txData = $tx->toArray();

        $txData['attachments'] = array_map(function($a){
            return [
                'id' => $a['id'],
                'file_name' => $a['file_name'] ?? $a['name'] ?? '',
                'file_path' => $a['file_path'] ?? null,
                'mime_type' => $a['mime_type'] ?? null,
                'size' => $a['size'] ?? null,
                'uploaded_at' => $a['uploaded_at'] ?? null,
                'url' => Storage::disk('public')->url($a['file_path']),
            ];
        }, $txData['attachments']);
        
        return response()->json($txData);
    }

    public function update(Request $request, $id)
    {
        return DB::transaction(function() use ($request, $id) {
            $tx = IncomingTransaction::with('attachments')->findOrFail($id);

            $request->validate([
                'in_code' => 'nullable|string',
                'date' => 'required|date',
                'item_id' => 'required|integer|exists:items,id',
                'in_quantity' => 'required|integer|min:1',
                'supplier' => 'nullable|string|max:255',
                'notes' => 'nullable|string',
                'attachments.*' => 'file|mimes:jpg,jpeg,png,gif,pdf|max:8192',
                'remove_attachment_ids' => 'nullable|array',
                'remove_attachment_ids.*' => 'integer',
            ]);

            // parse date
            $date = Carbon::parse($request->date);

            // snapshot before
            $before = $tx->only(['id','in_code','date','item_id','in_quantity','supplier','notes']);
            $originalItemId = $tx->item_id;
            $originalQty = (int) ($tx->in_quantity ?? 0);

            // update fields
            $tx->update([
                'in_code' => $request->input('in_code', $tx->in_code),
                'date' => $date,
                'item_id' => $request->item_id,
                'in_quantity' => $request->in_quantity,
                'supplier' => $request->supplier,
                'notes' => $request->notes,
            ]);

            // removals
            $deletedAttachmentsInfo = [];
            $remove = $request->input('remove_attachment_ids', []);
            if (is_array($remove) && count($remove)) {
                $toRemove = $tx->attachments()->whereIn('id', $remove)->get();
                foreach ($toRemove as $att) {
                    $deletedAttachmentsInfo[] = ['id' => $att->id, 'file_name' => $att->file_name ?? null];
                    Storage::disk('public')->delete($att->file_path);
                    $att->delete();
                }
            }

            // new uploads
            $addedAttachmentsInfo = [];
            if ($request->hasFile('attachments')) {
                foreach ($request->file('attachments') as $file) {
                    $path = $file->store('incoming_attachments', 'public');
                    $att = IncomingAttachment::create([
                        'incoming_transaction_id' => $tx->id,
                        'file_name' => $file->getClientOriginalName(),
                        'file_path' => $path,
                        'mime_type' => $file->getClientMimeType(),
                        'size' => $file->getSize(),
                        'uploaded_at' => now(),
                    ]);
                    $addedAttachmentsInfo[] = ['id' => $att->id, 'file_name' => $att->file_name];
                }
            }

            // adjust stock
            $newItemId = $tx->item_id;
            $newQty = (int) ($tx->in_quantity ?? 0);
            $stockSummary = [];
            if ($originalItemId == $newItemId) {
                $delta = $newQty - $originalQty;
                if ($delta > 0) {
                    Items::where('id', $newItemId)->increment('item_quantity', $delta);
                    $stockSummary = ['item_id' => $newItemId, 'delta' => $delta, 'action' => 'increment'];
                } elseif ($delta < 0) {
                    Items::where('id', $newItemId)->decrement('item_quantity', abs($delta));
                    $stockSummary = ['item_id' => $newItemId, 'delta' => $delta, 'action' => 'decrement'];
                }
            } else {
                if ($originalItemId) {
                    $origItem = Items::find($originalItemId);
                    if ($origItem && $originalQty > 0) {
                        $origItem->decrement('item_quantity', $originalQty);
                    }
                }
                if ($newItemId) {
                    $newItem = Items::find($newItemId);
                    if ($newItem && $newQty > 0) {
                        $newItem->increment('item_quantity', $newQty);
                    }
                }
                $stockSummary = [
                    'returned_item_id' => $originalItemId,
                    'returned_qty' => $originalQty,
                    'added_item_id' => $newItemId,
                    'added_qty' => $newQty,
                    'action' => 'moved'
                ];
            }

            // reload for response
            $tx->load('item','attachments','creator');
            $txData = $tx->toArray();
            $txData['attachments'] = array_map(function($a){
                $a['url'] = Storage::disk('public')->url($a['file_path']);
                return $a;
            }, $txData['attachments']);

            // compute lightweight changes
            $after = $tx->only(['id','in_code','date','item_id','in_quantity','supplier','notes']);
            $changes = [];
            foreach ($after as $k => $v) {
                $beforeVal = isset($before[$k]) ? (string) $before[$k] : null;
                $afterVal = isset($v) ? (string) $v : null;
                if ($beforeVal !== $afterVal) {
                    $changes[$k] = ['before' => $before[$k] ?? null, 'after' => $v];
                }
            }

            // LOG: Updated incoming transaction
            ActivityLogger::log(
                "Updated incoming transaction " . ($tx->in_code ?? $tx->id),
                auth()->user(),
                [
                    'category' => 'incoming',
                    'transaction_id' => $tx->id,
                    'transaction_code' => $tx->in_code,
                    'changes' => $changes,
                    'attachments_deleted' => $deletedAttachmentsInfo,
                    'attachments_added' => $addedAttachmentsInfo,
                    'stock_summary' => $stockSummary,
                ],
                $request->ip(),
                'incoming'
            );

            return response()->json(['success' => true, 'data' => $txData], 200);
        });
    }

    public function destroy($id)
    {
        return DB::transaction(function() use ($id) {
            $tx = IncomingTransaction::with('attachments','item','creator')->findOrFail($id);

            // capture info before delete
            $txInfo = [
                'id' => $tx->id,
                'code' => $tx->in_code,
                'item_id' => $tx->item_id,
                'item_name' => $tx->item->item_name ?? null,
                'quantity' => $tx->in_quantity,
            ];
            $attachmentsInfo = $tx->attachments->map(fn($a) => ['id'=>$a->id,'file_name'=>$a->file_name])->toArray();

            // optionally adjust stock if model doesn't do it in boot()
            if ($tx->item_id && $tx->in_quantity) {
                $item = Items::find($tx->item_id);
                if ($item) {
                    // reverse incoming -> subtract quantity
                    $item->decrement('item_quantity', $tx->in_quantity);
                    if ($item->item_quantity < 0) $item->update(['item_quantity' => 0]);
                }
            }

            // delete attachments files & rows
            foreach ($tx->attachments as $att) {
                Storage::disk('public')->delete($att->file_path);
                $att->delete();
            }

            $tx->delete();

            // LOG: Deleted incoming transaction
            ActivityLogger::log(
                "Deleted incoming transaction " . ($txInfo['code'] ?? $txInfo['id']),
                auth()->user(),
                [
                    'category' => 'incoming',
                    'transaction' => $txInfo,
                    'attachments_deleted' => $attachmentsInfo,
                ],
                request()->ip(),
                'incoming'
            );

            return response()->json(['success' => true], 200);
        });
    }
    public function export(Request $request)
    {
        // Validasi (opsional)
        $request->validate([
            'year' => 'nullable|integer',
            'month' => 'nullable|integer|between:1,12',
            'item_id' => 'nullable|integer|exists:items,id',
            'q' => 'nullable|string',
        ]);

        // Build query utama
        $q = IncomingTransaction::with(['item', 'attachments', 'creator'])
            ->orderBy('date', 'desc');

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
            $q->where(function ($wr) use ($s) {
                $wr->where('in_code', 'like', "%{$s}%")
                    ->orWhere('supplier', 'like', "%{$s}%")
                    ->orWhere('notes', 'like', "%{$s}%");
            });
        }

        $transactions = $q->get();

        // Label tahun & bulan
        $yearLabel = $request->year ? $request->year : 'All';
        $monthLabel = $request->month
            ? date('F', mktime(0, 0, 0, $request->month, 1))
            : 'All';

        // Set timezone ke Asia/Jakarta
        $tz = 'Asia/Jakarta';
        $generatedAt = Carbon::now($tz)->format('d-m-Y H:i:s');

        // Summary sheet
        $summaryRows = [
            ['Title', 'Incoming Transactions Report'],
            ['Year', $yearLabel],
            ['Month', $monthLabel],
            ['Jumlah Transaksi', number_format($transactions->count())],
            ['Generated By', auth()->user()
                ? (auth()->user()->name . ' - ' . (auth()->user()->role ?? ''))
                : 'System'],
            ['Generated At', $generatedAt],
        ];

        // Data sheet
        $dataRows = [];
        $header = [
            'No',
            'Transaction Code',
            'Date',
            'Time',
            'Item SKU',
            'Item Name',
            'Incoming Quantity',
            'Supplier',
            'Notes',
            'Created By',
            'Attachments'
        ];
        $dataRows[] = $header;

        $i = 0;
        foreach ($transactions as $tx) {
            $i++;
            $date = $tx->date ? $tx->date->setTimezone($tz)->format('d-m-Y') : '';
            $time = $tx->date ? $tx->date->setTimezone($tz)->format('H:i') : '';
            $code = $tx->in_code ?? $tx->code ?? $tx->id;
            $itemSku = $tx->item->sku ?? ($tx->item_sku ?? '');
            $itemName = $tx->item->item_name ?? ($tx->item_name ?? $tx->item->name ?? '');
            $qty = $tx->in_quantity ?? $tx->quantity ?? '';
            $supplier = $tx->supplier ?? '';
            $notes = $tx->notes ?? '';
            $createdBy = $tx->creator
                ? ($tx->creator->name . ' - ' . ($tx->creator->role ?? ''))
                : ($tx->created_by_name ?? '');
            $attNames = collect($tx->attachments)->map(function ($a) {
                return $a['file_name']
                    ?? ($a['file_path'] ? basename($a['file_path']) : ($a['name'] ?? ''));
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
                $supplier,
                $notes,
                $createdBy,
                $attachmentsCell,
            ];
        }

        // Nama file export
        $filename = 'incoming-report-' .
            ($request->year ? $request->year : now()->year) .
            '-' . now($tz)->format('Ymd_His') . '.xlsx';

        // Export
        $export = new IncomingTransactionsExport($summaryRows, $dataRows, 'Incoming Transactions Report');

        // LOG: Export performed
        ActivityLogger::log(
            "Exported incoming transactions report",
            auth()->user(),
            [
                'category' => 'incoming',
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
            'incoming'
        );

        return Excel::download($export, $filename);
    }
}
