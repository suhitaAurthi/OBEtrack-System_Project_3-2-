<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AttendanceWarning extends Model
{
    protected $guarded = [];
    protected $casts = ['rolls' => 'array', 'auto' => 'boolean'];

    public function toApp(?string $onlyRoll = null): array
    {
        $rolls = array_map('strval', $this->rolls ?? []);
        return [
            'id' => 'w' . $this->id,
            'offeringId' => $this->offering_id,
            'rolls' => $onlyRoll ? array_values(array_intersect($rolls, [$onlyRoll])) : $rolls,
            'sentAt' => $this->sent_at,
            'sentBy' => $this->sent_by,
            'auto' => $this->auto,
            'level' => $this->level,
        ];
    }
}
