<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ClassSession extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $guarded = [];
    protected $casts = ['records' => 'array', 'period' => 'integer', 'length' => 'integer', 'weight' => 'integer'];

    /** Shape the app uses (context/AttendanceContext.js sessions). */
    public function toApp(?string $onlyRoll = null): array
    {
        $records = $this->records;
        if ($onlyRoll !== null && is_array($records)) {
            // A student sees only their own mark on a sheet.
            $records = array_key_exists($onlyRoll, $records) ? [$onlyRoll => $records[$onlyRoll]] : [];
        }
        return [
            'id' => $this->id,
            'offeringId' => $this->offering_id,
            'group' => $this->group,
            'date' => substr((string) $this->date, 0, 10),
            'period' => $this->period,
            'length' => $this->length,
            'weight' => $this->weight,
            'topic' => $this->topic,
            'records' => $records === null ? null : (object) $records,
            'createdBy' => $this->created_by,
            'takenBy' => $this->taken_by,
            'takenAt' => $this->taken_at,
            'editedBy' => $this->edited_by,
            'editedAt' => $this->edited_at,
        ];
    }
}
