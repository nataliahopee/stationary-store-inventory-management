<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class AttachmentResource extends JsonResource
{
    public function toArray($request)
    {
        return [
            'id' => $this->id,
            'file_name' => $this->file_name,
            'url' => $this->url,
            // tampilkan uploaded_at dalam timezone app
            'uploaded_at' => $this->uploaded_at ? $this->uploaded_at->setTimezone(config('app.timezone') ?? 'Asia/Jakarta')->toDateTimeString() : null,
            // atau gunakan accessor:
            // 'uploaded_at_display' => $this->uploaded_at_for_display,
        ];
    }
}
