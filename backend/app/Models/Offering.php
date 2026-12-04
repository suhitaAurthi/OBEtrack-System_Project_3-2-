<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Offering extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $guarded = [];
    protected $casts = [
        'teacher_ids' => 'array',
        'section_teachers' => 'array',
        'extra_rolls' => 'array',
        'routine' => 'array',
        'archived' => 'boolean',
        'year' => 'integer',
        'term' => 'integer',
    ];

    public function bookId(): string
    {
        return $this->course_id . '|' . $this->batch_id;
    }

    public function isLive(): bool
    {
        return $this->status === 'approved' && ! $this->archived;
    }

    public function taughtBy(?string $teacherId): bool
    {
        return $teacherId !== null && in_array($teacherId, $this->teacher_ids ?? [], true);
    }

    /** Shape the app uses (data/attendanceData.js OFFERINGS). */
    public function toApp(): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'title' => $this->title,
            'type' => $this->type,
            'courseId' => $this->course_id,
            'batchId' => $this->batch_id,
            'session' => $this->session,
            'year' => $this->year,
            'term' => $this->term,
            'status' => $this->status,
            'headNote' => $this->head_note ?? '',
            'archived' => $this->archived,
            'teacherIds' => $this->teacher_ids ?? [],
            // who teaches each section; older rows: every teacher, both sections
            'sectionTeachers' => $this->section_teachers ?? ['A' => $this->teacher_ids ?? [], 'B' => $this->teacher_ids ?? []],
            'extraRolls' => $this->extra_rolls ?? [],
            'routine' => $this->routine ?? [],
            'proposedAt' => optional($this->proposed_at)->toDateTimeString(),
            'reviewedAt' => optional($this->reviewed_at)->toDateTimeString(),
        ];
    }

    protected function casts(): array
    {
        return ['proposed_at' => 'datetime', 'reviewed_at' => 'datetime'];
    }
}
