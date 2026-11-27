<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Offering;
use App\Models\Student;
use App\Models\User;
use App\Support\Roster;

abstract class ApiController extends Controller
{
    protected function deny(string $message = 'You are not allowed to do this.')
    {
        abort(response()->json(['message' => $message], 403));
    }

    protected function requireRole(User $u, string ...$roles): void
    {
        if (! in_array($u->role, $roles, true)) $this->deny();
    }

    /** Does this login teach the offering? (the head teaches too) */
    protected function teaches(User $u, Offering $o): bool
    {
        return $o->status === 'approved' && $o->taughtBy($u->actingTeacherId());
    }

    /** Offerings a student is enrolled in: own batch's + courses re-taken. */
    protected function enrolledOfferings(string $roll)
    {
        $student = Student::find($roll);
        return Offering::where('status', 'approved')->where('archived', false)->get()
            ->filter(fn (Offering $o) => ($student && $o->batch_id === $student->batch_id && Roster::enrolled($o, $roll)) || in_array($roll, $o->extra_rolls ?? [], true))
            ->values();
    }
}
