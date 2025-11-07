<?php

namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class OutgoingTransaction extends Model {
    use SoftDeletes;

    protected $fillable = ['out_code','date','item_id','out_quantity','notes','created_by'];
    protected $casts = ['date' => 'datetime'];

    public function item() { return $this->belongsTo(Items::class, 'item_id'); }
    public function attachments() { return $this->hasMany(OutgoingAttachment::class, 'outgoing_transaction_id'); }
    public function creator() { return $this->belongsTo(User::class, 'created_by'); }
}
