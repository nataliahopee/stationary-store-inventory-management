<?php

namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use App\Models\Categories;

class CategoryController extends Controller {
    public function index(){
        return response()->json(
            Categories::orderBy('category_name')
            ->get()
        ); 
    }
}
