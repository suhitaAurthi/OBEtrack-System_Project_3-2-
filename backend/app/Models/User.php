<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

/**
 * Who signs in: admin (the head; teacher_id = the head's teacher row),
 * coordinator (static login, acts for the teacher the head picked),
 * teacher (teacher_id) or student (roll).
 */
class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = ['name', 'username', 'role', 'teacher_id', 'roll', 'email', 'password'];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return ['password' => 'hashed'];
    }

    public function isAdmin(): bool { return $this->role === 'admin'; }
    public function isCoordinator(): bool { return $this->role === 'coordinator'; }
    public function isTeacher(): bool { return $this->role === 'teacher'; }
    public function isStudent(): bool { return $this->role === 'student'; }

    /** The teacher whose classes this login may run (the head teaches too). */
    public function actingTeacherId(): ?string
    {
        return in_array($this->role, ['teacher', 'admin'], true) ? $this->teacher_id : null;
    }

    public function pushTokens()
    {
        return $this->hasMany(PushToken::class);
    }
}
