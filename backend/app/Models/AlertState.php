<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AlertState extends Model
{
    protected $table = 'attendance_alert_states';
    public $incrementing = false;
    protected $primaryKey = null;
    protected $guarded = [];
}
