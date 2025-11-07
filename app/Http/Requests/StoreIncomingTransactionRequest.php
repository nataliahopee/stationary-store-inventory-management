<?php
namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreIncomingTransactionRequest extends FormRequest
{
    public function authorize() { return auth()->check(); }

    public function rules()
    {
        return [
            'in_code' => 'required|string|unique:incoming_transactions,in_code',
            'date' => 'required|date',
            'item_id' => 'required|exists:items,id',
            'in_quantity' => 'required|integer|min:1',
            'supplier' => 'nullable|string|max:255',
            'notes' => 'nullable|string',
            'attachments.*' => 'file|mimes:jpg,jpeg,png,pdf|max:8192',
        ];
    }

}
