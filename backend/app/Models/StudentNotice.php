<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StudentNotice extends Model
{
    protected $guarded = [];
    protected $casts = ['read_at' => 'datetime', 'pct' => 'float'];

    public function toApp(): array
    {
        return [
            'id' => $this->id,
            'kind' => $this->kind,
            'offeringId' => $this->offering_id,
            'pct' => $this->pct,
            'title' => $this->title,
            'body' => $this->body,
            'read' => $this->read_at !== null,
            'createdAt' => $this->created_at->toDateTimeString(),
        ];
    }
}
