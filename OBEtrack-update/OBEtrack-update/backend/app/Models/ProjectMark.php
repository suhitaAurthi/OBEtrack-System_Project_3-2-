<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProjectMark extends Model
{
    public $incrementing = false;
    protected $primaryKey = null;
    protected $guarded = [];
    protected $casts = ['marks' => 'array'];
}
