<?php
namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

class UsersTableSeeder extends Seeder
{
    public function run()
    {
        $users = [
            [
                'name'=>'Admin User',
                'email'=>'admin@example.com',
                'password'=>Hash::make('password123'),
                'role'=>'admin',
                'status'=>'active'
            ],
            [
                'name'=>'Manager User',
                'email'=>'manager@example.com',
                'password'=>Hash::make('password123'),
                'role'=>'manager',
                'status'=>'active'
            ],
            [
                'name'=>'Staff User',
                'email'=>'staff@example.com',
                'password'=>Hash::make('password123'),
                'role'=>'staff',
                'status'=>'active'
            ],
        ];

        foreach ($users as $u) {
            User::updateOrCreate(['email'=>$u['email']], $u);
        }
    }
}
