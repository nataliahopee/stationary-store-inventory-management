<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class ActivityLog extends Model
{
    protected $fillable = ['timestamp','user_id','user_name','role','category','activity','ip','meta'];
    protected $casts = ['timestamp' => 'datetime', 'meta' => 'array'];
}
