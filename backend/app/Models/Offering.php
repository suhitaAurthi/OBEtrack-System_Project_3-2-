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
        'parts' => 'array',
        'extra_rolls' => 'array',
        'routine' => 'array',
        'checklist' => 'array',
        'archived' => 'boolean',
        'year' => 'integer',
        'term' => 'integer',
    ];

    /** OBE checklist items; the head approves `mapping`, the course's teachers tick the rest. */
    public const CHECKLIST = ['outline', 'mapping', 'plan', 'marks', 'scripts', 'feedback', 'report'];
    public const CHECKLIST_HEAD = ['mapping'];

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

    /**
     * Part 1 / Part 2 teachers of a theory course. Kept only while both are
     * still among its teachers; otherwise the teachers in list order.
     */
    public function partsOrDefault(): array
    {
        $ids = array_values($this->teacher_ids ?? []);
        $p = $this->parts ?? [];
        $ok = fn ($id) => $id !== null && in_array($id, $ids, true);
        // a teacher still on the course keeps their part; a newcomer gets the free one
        $p1 = $ok($p['p1'] ?? null) ? $p['p1'] : null;
        $p2 = $ok($p['p2'] ?? null) && ($p['p2'] ?? null) !== $p1 ? $p['p2'] : null;
        $rest = array_values(array_filter($ids, fn ($id) => $id !== $p1 && $id !== $p2));
        if ($p1 === null) $p1 = array_shift($rest) ?? $p2;
        if ($p2 === null) $p2 = array_shift($rest) ?? $p1;
        return ['p1' => $p1, 'p2' => $p2];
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
            // theory: who takes Part 1 (term-final Section A) and Part 2 (Section B)
            'parts' => $this->type === 'theory' ? $this->partsOrDefault() : null,
            'extraRolls' => $this->extra_rolls ?? [],
            'routine' => $this->routine ?? [],
            // OBE checklist: { key: { done, by, at } }
            'checklist' => (object) ($this->checklist ?? []),
            'proposedAt' => optional($this->proposed_at)->toDateTimeString(),
            'reviewedAt' => optional($this->reviewed_at)->toDateTimeString(),
        ];
    }

    protected function casts(): array
    {
        return ['proposed_at' => 'datetime', 'reviewed_at' => 'datetime'];
    }
}
