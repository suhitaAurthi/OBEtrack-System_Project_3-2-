<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Feedback extends Model
{
    protected $table = 'feedback';
    protected $guarded = [];
    protected $casts = ['ratings' => 'array'];

    public function toApp(): array
    {
        return [
            'id' => 'fb' . $this->id,
            'offeringId' => $this->offering_id,
            'teacherId' => $this->teacher_id,
            'ratings' => $this->ratings,
            'comment' => $this->comment ?? '',
        ];
    }
}
