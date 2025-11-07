<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Carbon\Carbon;

class CategoriesSeeder extends Seeder
{
    public function run()
    {
        $now = Carbon::now();

        $rows = [
            ['category_name'=>'Writing Instruments','category_code'=>'WRI','category_icon'=>'icon-wi.png'],
            ['category_name'=>'Paper Products','category_code'=>'PPR','category_icon'=>'icon-pp.png'],
            ['category_name'=>'Organizing & Filing','category_code'=>'OF','category_icon'=>'icon-of.png'],
            ['category_name'=>'Stationery Tools','category_code'=>'TLS','category_icon'=>'icon-st.png'],
            ['category_name'=>'Others','category_code'=>'OTH','category_icon'=>'icon-ot.png'],
        ];

        foreach ($rows as $r) {
            DB::table('categories')->insert(array_merge($r, ['created_at'=>$now, 'updated_at'=>$now]));
        }
    }
}
