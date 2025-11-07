<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class ItemResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'id' => $this->id,
            'sku' => $this->sku,
            'item_name' => $this->item_name,
            'item_code' => $this->item_code,
            'item_brand' => $this->item_brand,
            'category' => $this->whenLoaded('category') ? [
                'id' => $this->category->id,
                'name' => $this->category->category_name,
                'code' => $this->category->category_code,
            ] : null,
            'item_quantity' => $this->item_quantity,
            'item_description' => $this->item_description,
            // attachments: return as array (when loaded)
            'attachments' => $this->whenLoaded('attachments') ? $this->attachments->map(function($a){
                return [
                    'id' => $a->id,
                    'file_name' => $a->file_name,
                    'file_path' => $a->file_path,
                    'mime_type' => $a->mime_type,
                    'size' => $a->size,
                    'uploaded_at' => $a->uploaded_at,
                    'url' => $a->url ?? url('/storage/' . ltrim($a->file_path, '/')),
                ];
            })->values() : [],
            'created_by' => $this->created_by,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
