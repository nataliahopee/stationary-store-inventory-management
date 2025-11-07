<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Items extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'sku','item_name','item_code','item_brand','category_id',
        'item_quantity','item_description','created_by'
    ];

    public function category()
    {
        // foreign key di tabel items = category_id, primary key di categories = id
        return $this->belongsTo(Categories::class, 'category_id', 'id');
    }

    public function attachments() { return $this->hasMany(Attachments::class, 'item_id'); }
    public function creator() { return $this->belongsTo(User::class, 'created_by'); }
}
