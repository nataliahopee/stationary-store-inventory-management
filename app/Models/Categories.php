<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Categories extends Model
{
    protected $fillable = ['category_name','category_code','category_icon'];

    protected $appends = ['icon_url']; // opsional, bila mau auto-include

    public function items()
    {
        return $this->hasMany(Items::class);
    }

    // accessor untuk URL icon public
    public function getIconUrlAttribute()
    {
        if (empty($this->category_icon)) return null;

        // jika sudah path lengkap (mengandung category_icons atau /storage/...) gunakan langsung
        if (Str::startsWith($this->category_icon, 'http') || Str::startsWith($this->category_icon, '/storage') || Str::contains($this->category_icon, 'category_icons')) {
            // pastikan leading slash
            $path = ltrim($this->category_icon, '/');
            return Str::startsWith($this->category_icon, 'http') ? $this->category_icon : url($path);
        }

        // default: nama file saja -> gabungkan dengan folder category_icons
        return url('storage/category_icons/' . ltrim($this->category_icon, '/'));
    }
}

