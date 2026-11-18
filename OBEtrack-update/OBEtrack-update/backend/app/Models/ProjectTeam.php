<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProjectTeam extends Model
{
    protected $guarded = [];
    protected $casts = ['members' => 'array'];

    public function documents()
    {
        return $this->hasMany(ProjectDocument::class);
    }

    public function hasMember(?string $roll): bool
    {
        return $roll !== null && in_array($roll, $this->members ?? [], true);
    }

    public function key(): string
    {
        return $this->project_course_id . '|' . $this->team_no;
    }
}
