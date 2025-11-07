<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class IncomingAttachment extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'incoming_transaction_id','file_name','file_path','mime_type','size','uploaded_at'
    ];

    protected $casts = [
        'uploaded_at' => 'datetime',
    ];

    protected $dates = [
        'uploaded_at','deleted_at'
    ];

    public function transaction()
    {
        return $this->belongsTo(IncomingTransaction::class, 'incoming_transaction_id');
    }
}
