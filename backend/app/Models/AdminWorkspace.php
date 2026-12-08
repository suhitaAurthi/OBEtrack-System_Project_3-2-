<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** The single row holding the coordinator's draft and the review state. */
class AdminWorkspace extends Model
{
    public $incrementing = false;
    protected $guarded = [];
    protected $casts = [
        'draft' => 'array',
        'submitted' => 'array',
        'suggestions' => 'array',
        'live_duties' => 'array',
        'version' => 'integer',
    ];

    public static function current(bool $lock = false): self
    {
        $q = static::query();
        if ($lock) $q->lockForUpdate();
        return $q->find(1) ?? static::create(['id' => 1, 'version' => 0]);
    }

    /** null draft / liveDuties = not created yet: the app starts them from the approved data. */
    public function toApp(): array
    {
        return [
            'version' => $this->version,
            'draft' => $this->draft,
            'submitted' => (object) ($this->submitted ?? []),
            'suggestions' => $this->suggestions ?? [],
            'liveDuties' => $this->live_duties,
            'updatedBy' => $this->updated_by,
            'updatedAt' => optional($this->updated_at)->toIso8601String(),
        ];
    }
}
