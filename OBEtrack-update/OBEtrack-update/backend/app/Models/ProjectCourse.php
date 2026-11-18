<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProjectCourse extends Model
{
    public $incrementing = false;
    public $timestamps = false;
    protected $keyType = 'string';
    protected $guarded = [];
    protected $casts = ['rubric' => 'array'];
}
