<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Carbon\Carbon;

class Attachments extends Model
{
    protected $fillable = ['file_name','file_path','mime_type','size','uploaded_at','item_id'];

    protected $dates = ['uploaded_at'];

    public function getUrlAttribute()
    {
        return url('/storage/' . ltrim($this->file_path, '/'));
    }

    public function item()
    {
        return $this->belongsTo(\App\Models\Items::class, 'item_id');
    }

    protected $casts = [
        'uploaded_at' => 'datetime',
    ];

    public function getUploadedAtForDisplayAttribute()
    {
        if (!$this->uploaded_at) return null;
        // konversi ke timezone aplikasi / Asia/Jakarta
        return $this->uploaded_at->setTimezone(config('app.timezone') ?: 'Asia/Jakarta')->format('Y-m-d H:i:s');
    }
}
