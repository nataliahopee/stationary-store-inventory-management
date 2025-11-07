<?php

namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class OutgoingAttachment extends Model {
    use SoftDeletes;
    protected $fillable = ['outgoing_transaction_id','file_name','file_path','mime_type','size','uploaded_at'];
    protected $casts = ['uploaded_at' => 'datetime'];

    public function transaction() { return $this->belongsTo(OutgoingTransaction::class, 'outgoing_transaction_id'); }
}

