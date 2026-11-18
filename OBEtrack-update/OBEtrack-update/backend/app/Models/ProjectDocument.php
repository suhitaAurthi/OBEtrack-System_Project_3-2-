<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProjectDocument extends Model
{
    protected $guarded = [];

    public function team()
    {
        return $this->belongsTo(ProjectTeam::class, 'project_team_id');
    }

    public function toApp(): array
    {
        return [
            'id' => $this->id,
            'kind' => $this->kind,
            'name' => $this->original_name,
            'size' => $this->size,
            'mime' => $this->mime,
            'sha256' => $this->sha256,
            'uploadedBy' => $this->uploaded_by,
            'uploadedAt' => $this->created_at->toDateTimeString(),
        ];
    }
}
