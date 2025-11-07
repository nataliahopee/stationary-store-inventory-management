<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Items;
use App\Models\Attachments;
use App\Http\Resources\ItemResource;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\Auth;
use App\Services\ActivityLogger;

class ItemsController extends Controller
{
    public function index(Request $request)
    {
        $q = $request->query('q');
        $perPage = (int) $request->query('perPage', 10);
        $brand = $request->query('brand');
        $category = $request->query('category');

        // eager load attachments (plural)
        $query = Items::with(['category','attachments']);

        if ($q) {
            $query->where(function($q2) use ($q) {
                $q2->where('item_name','like',"%{$q}%")
                ->orWhere('item_code','like',"%{$q}%")
                ->orWhere('item_brand','like',"%{$q}%");
            });
        }

        if ($brand) {
            $query->where('item_brand', $brand);
        }

        if ($category) {
            $query->where('category_id', $category);
        }

        $pag = $query->orderBy('created_at','desc')->paginate($perPage);
        return response()->json($pag);
    }

    public function show(Items $item)
    {
        $item->load(['category','attachments']);
        return new ItemResource($item);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'item_name' => 'required|string|max:255',
            'item_code' => 'nullable|string|max:100|unique:items,item_code',
            'sku' => 'nullable|string|max:100|unique:items,sku',
            'item_brand' => 'nullable|string|max:255',
            'category_id' => 'nullable|exists:categories,id',
            'item_quantity' => 'nullable|integer|min:0',
            'item_description' => 'nullable|string',
        ]);

        $data['created_by'] = Auth::id();
        $item = Items::create($data);

        $createdAttachments = [];
        // handle multiple attachments[] (frontend sends attachments[] files)
        if ($files = $request->file('attachments')) {
            foreach ($files as $file) {
                $path = $file->store('attachments', 'public');
                $att = Attachments::create([
                    'file_name' => $file->getClientOriginalName(),
                    'file_path' => $path,
                    'mime_type' => $file->getClientMimeType(),
                    'size' => $file->getSize(),
                    'uploaded_at' => now(),
                    'item_id' => $item->id,
                ]);
                $createdAttachments[] = ['id' => $att->id, 'file_name' => $att->file_name];
            }
        }

        $item->load(['category','attachments']);

        // Log creation with category 'items'
        ActivityLogger::log(
            "Created item",
            auth()->user(),
            [
                'category' => 'items',
                'item_id' => $item->id,
                'item_name' => $item->item_name ?? null,
                'sku' => $item->sku ?? null,
                'created_by' => $item->created_by ?? Auth::id(),
                'attachments_created' => count($createdAttachments),
                'attachments' => array_slice($createdAttachments, 0, 5) // ringkas, jika banyak
            ],
            $request->ip(),
            'items'
        );

        $item->load(['category','attachments']);
        return (new ItemResource($item))->response()->setStatusCode(201);
    }

    public function update(Request $request, Items $item)
    {
        $data = $request->validate([
            'item_name' => 'required|string|max:255',
            'item_code' => ['nullable','string','max:100', Rule::unique('items','item_code')->ignore($item->id)],
            'sku' => ['nullable','string','max:100', Rule::unique('items','sku')->ignore($item->id)],
            'item_brand' => 'nullable|string|max:255',
            'category_id' => 'nullable|exists:categories,id',
            'item_quantity' => 'nullable|integer|min:0',
            'item_description' => 'nullable|string',
            'remove_attachment_ids' => 'nullable|array', // optional list of attachment ids to delete
            'remove_attachment_ids.*' => 'integer|exists:attachments,id',
        ]);

        // snapshot before changes for audit
        $before = $item->only([
            'id','item_name','item_code','sku','item_brand','category_id','item_quantity','item_description'
        ]);

        $deletedAttachmentsInfo = [];
        if ($request->filled('remove_attachment_ids')) {
            $ids = $request->input('remove_attachment_ids', []);
            $toDelete = Attachments::whereIn('id', $ids)->where('item_id', $item->id)->get();
            foreach ($toDelete as $att) {
                $deletedAttachmentsInfo[] = ['id' => $att->id, 'file_name' => $att->file_name];
                Storage::disk('public')->delete($att->file_path);
                $att->delete();
            }
        }

        $addedAttachmentsInfo = [];
        if ($files = $request->file('attachments')) {
            foreach ($files as $file) {
                $path = $file->store('attachments', 'public');
                $att = Attachments::create([
                    'file_name' => $file->getClientOriginalName(),
                    'file_path' => $path,
                    'mime_type' => $file->getClientMimeType(),
                    'size' => $file->getSize(),
                    'uploaded_at' => now(),
                    'item_id' => $item->id,
                ]);
                $addedAttachmentsInfo[] = ['id' => $att->id, 'file_name' => $att->file_name];
            }
        }

        $item->update($data);
        $item->load(['category','attachments']);

        $after = $item->only([
            'id','item_name','item_code','sku','item_brand','category_id','item_quantity','item_description'
        ]);

        $changes = [];
        foreach ($after as $k => $v) {
            $beforeVal = isset($before[$k]) ? (string) $before[$k] : null;
            $afterVal = isset($v) ? (string) $v : null;
            if ($beforeVal !== $afterVal) {
                $changes[$k] = ['before' => $before[$k] ?? null, 'after' => $v];
            }
        }

        // Log update with category 'items'
        ActivityLogger::log("Updated item", auth()->user(), [
            'category' => 'items',
            'item_id' => $item->id,
            'item_name' => $item->item_name ?? null,
            'changes' => $changes,
            'attachments_deleted' => $deletedAttachmentsInfo,
            'attachments_added' => $addedAttachmentsInfo,
        ], $request->ip(), 'items');

        return new ItemResource($item);
    }

    public function destroy(Items $item)
    {
        // capture info before deleting for audit
        $itemInfo = $item->only(['id','item_name','item_code','sku','item_brand']);
        $attachmentsInfo = $item->attachments->map(function($att){
            return ['id' => $att->id, 'file_name' => $att->file_name];
        })->toArray();

        // delete attachments files and rows
        foreach ($item->attachments as $att) {
            Storage::disk('public')->delete($att->file_path);
            $att->delete();
        }

        $item->delete();

        // Log deletion with category 'items'
        ActivityLogger::log(
            "Deleted item",
            auth()->user(),
            [
                'category' => 'items',
                'item' => $itemInfo,
                'attachments_deleted' => $attachmentsInfo,
            ],
            request()->ip(),
            'items'
        );

        return response()->json(['message'=>'Item deleted']);
    }
}
