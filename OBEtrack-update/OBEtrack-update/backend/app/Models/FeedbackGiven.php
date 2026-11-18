<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class FeedbackGiven extends Model
{
    protected $table = 'feedback_given';
    public $incrementing = false;
    protected $primaryKey = null;
    protected $guarded = [];
}
