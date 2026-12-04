<?php

namespace App\Http\Controllers\Api;

use App\Models\Offering;
use App\Models\Setting;
use App\Models\Teacher;
use App\Models\User;
use App\Support\Roster;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Teachers, the coordinator, and course offerings with the head's approval.
 *   head (admin)   add / remove teachers, pick the coordinator, approve or
 *                  send back offerings
 *   coordinator    create, change and delete offerings (each change goes to
 *                  the head again)
 */
class DepartmentController extends ApiController
{
    // POST /api/teachers
    public function addTeacher(Request $r)
    {
        $this->requireRole($r->user(), 'admin');
        $data = $r->validate([
            'name' => 'required|string|max:120',
            'email' => 'required|email|max:160|unique:teachers,email',
            'phone' => 'nullable|string|max:32',
            'designation' => 'nullable|string|max:80',
        ]);
        $base = Str::lower(preg_replace('/[^a-z0-9]/i', '', Str::before($data['email'], '@'))) ?: 'teacher';
        $username = $base;
        for ($i = 2; Teacher::where('username', $username)->exists() || User::where('username', $username)->exists(); $i++) $username = $base . $i;
        $password = config('obe.demo.teacher_password');
        $teacher = DB::transaction(function () use ($data, $username, $password) {
            $t = Teacher::create([
                'id' => 't' . Str::lower(Str::random(8)),
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'] ?? null,
                'designation' => $data['designation'] ?: 'Lecturer',
                'username' => $username,
            ]);
            User::create(['name' => $t->name, 'username' => $username, 'role' => 'teacher', 'teacher_id' => $t->id, 'email' => $t->email, 'password' => $password]);
            return $t;
        });
        return response()->json(['teacher' => $teacher->toApp(), 'initialPassword' => $password], 201);
    }

    // DELETE /api/teachers/{id} — their live courses go back to the coordinator.
    public function removeTeacher(Request $r, string $id)
    {
        $this->requireRole($r->user(), 'admin');
        $t = Teacher::findOrFail($id);
        if ($t->is_head) $this->deny("The head of the department can't be removed.");
        DB::transaction(function () use ($t) {
            foreach (Offering::all() as $o) {
                if (! in_array($t->id, $o->teacher_ids ?? [], true)) continue;
                $o->teacher_ids = array_values(array_diff($o->teacher_ids, [$t->id]));
                if ($o->section_teachers) $o->section_teachers = array_map(fn ($ids) => array_values(array_diff($ids, [$t->id])), $o->section_teachers);
                if (! $o->teacher_ids && ! $o->archived) {
                    $o->status = 'changes';
                    $o->head_note = 'The teacher was removed. Assign another teacher.';
                }
                $o->save();
            }
            if (Setting::get('coordinator_id') === $t->id) Setting::put('coordinator_id', null);
            User::where('teacher_id', $t->id)->where('role', 'teacher')->each(function ($u) { $u->tokens()->delete(); $u->delete(); });
            $t->delete();
        });
        return response()->json(['ok' => true, 'offerings' => Offering::orderBy('id')->get()->map->toApp(), 'coordinatorId' => Setting::get('coordinator_id')]);
    }

    // PUT /api/settings/coordinator { teacherId }
    public function setCoordinator(Request $r)
    {
        $this->requireRole($r->user(), 'admin');
        $data = $r->validate(['teacherId' => 'required|string|exists:teachers,id']);
        if (Teacher::find($data['teacherId'])->is_head) $this->deny('Pick a teacher other than the head.');
        Setting::put('coordinator_id', $data['teacherId']);
        return response()->json(['coordinatorId' => $data['teacherId']]);
    }

    private function offeringRules(): array
    {
        return [
            'code' => 'required|string|max:16',
            'title' => 'required|string|max:160',
            'type' => ['required', Rule::in(['theory', 'lab'])],
            'courseId' => 'required|string|max:16',
            'batchId' => 'required|string|exists:batches,id',
            'session' => 'required|string|max:16',
            'year' => 'required|integer|between:1,4',
            'term' => 'required|integer|between:1,2',
            'teacherIds' => 'required|array|min:1',
            'teacherIds.*' => 'string|exists:teachers,id',
            'extraRolls' => 'array',
            'extraRolls.*' => 'string|regex:/^\d{7}$/|exists:students,roll',
            'routine' => 'array|max:20',
            'routine.*.group' => ['required', Rule::in(['A', 'B', 'A1', 'A2', 'B1', 'B2'])],
            'routine.*.day' => 'required|integer|between:0,6',
            'routine.*.period' => 'required|integer|between:1,9',
            'routine.*.length' => 'required|integer|between:1,3',
        ];
    }

    // POST /api/offerings  and  PUT /api/offerings/{id}  (coordinator)
    public function saveOffering(Request $r, ?string $id = null)
    {
        $this->requireRole($r->user(), 'coordinator');
        $data = $r->validate($this->offeringRules());
        $existing = $id ? Offering::findOrFail($id) : null;
        if ($existing && $existing->archived) $this->deny('Offerings of earlier terms are closed.');
        $dup = Offering::where('code', $data['code'])->where('batch_id', $data['batchId'])->where('session', $data['session'])->where('archived', false)
            ->when($existing, fn ($q) => $q->where('id', '!=', $existing->id))->exists();
        if ($dup) return response()->json(['message' => "{$data['code']} is already offered to {$data['batchId']} this session."], 422);
        if ($existing && ($existing->batch_id !== $data['batchId'] || $existing->code !== $data['code'])) {
            return response()->json(['message' => 'The course and batch of an offering cannot change. Create a new offering instead.'], 422);
        }
        $o = $existing ?? new Offering(['id' => 'o' . Str::lower(Str::random(10))]);
        $o->fill([
            'code' => $data['code'], 'title' => $data['title'], 'type' => $data['type'], 'course_id' => $data['courseId'],
            'batch_id' => $data['batchId'], 'session' => $data['session'], 'year' => $data['year'], 'term' => $data['term'],
            'teacher_ids' => array_values(array_unique($data['teacherIds'])), 'extra_rolls' => array_values(array_unique($data['extraRolls'] ?? [])),
            'routine' => array_map(fn ($s) => ['group' => $s['group'], 'day' => (int) $s['day'], 'period' => (int) $s['period'], 'length' => (int) $s['length']], $data['routine'] ?? []),
            'status' => 'proposed', 'head_note' => '', 'proposed_at' => now(),
        ]);
        $o->archived = false;
        $o->save();
        Roster::flush();
        return response()->json(['offering' => $o->toApp()], $existing ? 200 : 201);
    }

    // DELETE /api/offerings/{id} (coordinator, only before approval)
    public function deleteOffering(Request $r, string $id)
    {
        $this->requireRole($r->user(), 'coordinator');
        $o = Offering::findOrFail($id);
        if ($o->status === 'approved') $this->deny('An approved offering cannot be deleted.');
        $o->delete();
        return response()->json(['ok' => true]);
    }

    // POST /api/offerings/{id}/review { decision: approved|changes, note }
    public function review(Request $r, string $id)
    {
        $this->requireRole($r->user(), 'admin');
        $data = $r->validate(['decision' => ['required', Rule::in(['approved', 'changes'])], 'note' => 'nullable|string|max:1000|required_if:decision,changes']);
        $o = Offering::findOrFail($id);
        $o->status = $data['decision'];
        $o->head_note = $data['decision'] === 'changes' ? $data['note'] : '';
        $o->reviewed_at = now();
        $o->save();
        return response()->json(['offering' => $o->toApp()]);
    }
}
