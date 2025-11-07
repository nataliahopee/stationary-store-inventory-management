<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Storage;
use App\Models\Items;

class IncomingTransaction extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'in_code','date','item_id','in_quantity','supplier','notes','created_by'
    ];

    protected $casts = [
        'date' => 'datetime',
    ];

    public function item() { return $this->belongsTo(Items::class, 'item_id'); }
    public function attachments() { return $this->hasMany(IncomingAttachment::class, 'incoming_transaction_id'); }
    public function creator() { return $this->belongsTo(User::class, 'created_by'); }

    protected static function booted()
    {
        // called when deleting (soft delete) or force deleting
        static::deleting(function (IncomingTransaction $tx) {
            // if it's force deleting, handle in forceDeleted
            if ($tx->isForceDeleting()) {
                return;
            }

            // SOFT delete path:
            // 1) soft-delete attachments (so they can be restored later)
            foreach ($tx->attachments as $att) {
                // call delete() to soft-delete attachment (attachment model uses SoftDeletes)
                $att->delete();
            }

            // 2) decrement item stock (treat delete as "cancel incoming" -> remove quantity)
            if ($tx->item_id && $tx->in_quantity) {
                $item = Items::find($tx->item_id);
                if ($item) {
                    $newQty = max(0, ($item->item_quantity ?? 0) - $tx->in_quantity);
                    $item->update(['item_quantity' => $newQty]);
                }
            }
        });

        static::restored(function (IncomingTransaction $tx) {
            // restore attachments and restore stock
            foreach ($tx->attachments()->withTrashed()->get() as $att) {
                $att->restore();
            }
            if ($tx->item_id && $tx->in_quantity) {
                $item = Items::find($tx->item_id);
                if ($item) {
                    $item->increment('item_quantity', $tx->in_quantity);
                }
            }
        });

        static::forceDeleted(function (IncomingTransaction $tx) {
            // permanent delete: delete attachment files and forceDelete attachment records
            foreach ($tx->attachments()->withTrashed()->get() as $att) {
                if (!empty($att->file_path)) {
                    Storage::disk('public')->delete($att->file_path);
                }
                $att->forceDelete();
            }
        });
    }
}
