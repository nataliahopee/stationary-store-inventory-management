<?php

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class AttachmentsSeeder extends Seeder
{
    public function run()
    {
        $now = Carbon::now();
        DB::table('attachments')->insert([
            'file_name' => 'placeholder.png',
            'file_path' => 'category_icons/placeholder.png', // pastikan file ada di storage/app/public/...
            'mime_type' => 'image/png',
            'size' => 12345,
            'uploaded_at' => $now,
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }
}
