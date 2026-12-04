<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A department notice from the head or coordinator. */
class DeptNotice extends Model
{
    protected $guarded = [];
    protected $casts = ['to' => 'array', 'pinned' => 'boolean'];

    /** Is this notice meant for the signed-in user? */
    public function isFor(User $u, ?string $batchId = null): bool
    {
        if ($u->isAdmin() || $u->isCoordinator()) return true;
        $to = $this->to ?? ['kind' => 'everyone'];
        $kind = $to['kind'] ?? 'everyone';
        if ($kind === 'everyone') return true;
        if ($u->isStudent()) {
            return $kind === 'students' || ($kind === 'batch' && $batchId !== null && ($to['batch'] ?? null) === $batchId);
        }
        if ($kind === 'teachers') return true;
        return $kind === 'teachers_list' && in_array($u->actingTeacherId(), $to['teacherIds'] ?? [], true);
    }

    public function toApp(): array
    {
        return [
            'id' => (string) $this->id,
            'title' => $this->title,
            'body' => $this->body,
            'audience' => $this->audience,
            'to' => $this->to ?? ['kind' => 'everyone'],
            'pinned' => $this->pinned,
            'postedBy' => $this->posted_by,
            'date' => $this->created_at->toDateString(),
            'at' => $this->created_at->toIso8601String(),
        ];
    }
}
