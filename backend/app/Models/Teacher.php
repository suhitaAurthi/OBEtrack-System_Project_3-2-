<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Teacher extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $guarded = [];
    protected $casts = ['is_head' => 'boolean'];

    /** Shape the app uses (data/attendanceData.js FACULTY). */
    public function toApp(bool $withPhone = true): array
    {
        $out = [
            'id' => $this->id,
            'name' => $this->name,
            'designation' => $this->designation,
            'email' => $this->email,
            'username' => $this->username,
            'isHead' => $this->is_head,
            'status' => $this->status ?? 'active',
            'office' => $this->office,
        ];
        if ($withPhone) $out['phone'] = $this->phone;
        return $out;
    }
}
