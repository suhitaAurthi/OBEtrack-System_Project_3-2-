<?php

namespace App\Http\Controllers\Api;

use App\Models\AdminWorkspace;
use App\Models\Offering;
use App\Models\Teacher;
use App\Models\User;
use App\Support\Roster;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * The head's and the coordinator's portals (context/AdminContext.js).
 *
 *   Approved data     offerings (section teachers + routine) — the same rows
 *                     the teacher and student portals read.
 *   Working copy      admin_workspaces: the coordinator's draft, which of its
 *                     changes were sent to the head, the head's notes, and
 *                     the approved duties.
 *
 *   PATCH /api/teachers/{id}         head: name, designation, email, phone, status
 *   PUT   /api/admin/workspace       head or coordinator: save the working copy
 *   POST  /api/admin/apply           head: approve changes into the offerings
 *   PUT   /api/offerings/{id}/parts  a teacher of the course: who takes Part 1
 *                                    and Part 2 (the two teachers decide)
 *
 * KUET: a course's teachers teach BOTH sections. A theory course has two;
 * Part 1 marks term-final Section A, Part 2 Section B. Each routine class
 * says who takes it: by = p1 | p2 | both (a combined class the two take in
 * turns), its room, and for labs that run every other week the group it
 * alternates with (alt).
 *
 * Both writes carry the version they were based on; if someone else saved
 * in between, the answer is 409 with the current copy, so nothing is lost
 * silently.
 */
class AdminController extends ApiController
{
    private const GROUPS = ['A', 'B', 'A1', 'A2', 'B1', 'B2'];

    private static function slot(array $s): array
    {
        $out = ['group' => $s['group'], 'day' => (int) $s['day'], 'period' => (int) $s['period'], 'length' => (int) $s['length']];
        foreach (['by', 'room', 'alt'] as $k) if (! empty($s[$k])) $out[$k] = $s[$k];
        return $out;
    }

    // PUT /api/offerings/{id}/parts { p1, p2 } — the course's own teachers
    public function setParts(Request $r, string $id)
    {
        $u = $r->user();
        $o = Offering::findOrFail($id);
        if ($o->type !== 'theory') return response()->json(['message' => 'Only theory courses have Part 1 and Part 2.'], 422);
        if (! $this->teaches($u, $o) && ! $u->isAdmin()) $this->deny('Only the teachers of this course can choose the parts.');
        $data = $r->validate(['p1' => 'required|string', 'p2' => 'required|string']);
        $ids = $o->teacher_ids ?? [];
        if (! in_array($data['p1'], $ids, true) || ! in_array($data['p2'], $ids, true)) {
            return response()->json(['message' => 'Both parts must be taken by teachers of this course.'], 422);
        }
        if ($data['p1'] === $data['p2'] && count($ids) > 1) {
            return response()->json(['message' => 'Part 1 and Part 2 need different teachers.'], 422);
        }
        $o->parts = ['p1' => $data['p1'], 'p2' => $data['p2']];
        $o->save();
        return response()->json(['offering' => $o->toApp()]);
    }

    // PATCH /api/teachers/{id}
    public function updateTeacher(Request $r, string $id)
    {
        $this->requireRole($r->user(), 'admin');
        $t = Teacher::findOrFail($id);
        $data = $r->validate([
            'name' => 'sometimes|required|string|max:120',
            'designation' => 'sometimes|nullable|string|max:80',
            'email' => ['sometimes', 'nullable', 'email', 'max:160', Rule::unique('teachers', 'email')->ignore($t->id)],
            'phone' => 'sometimes|nullable|string|max:32',
            'office' => 'sometimes|nullable|string|max:40',
            'status' => ['sometimes', Rule::in(['active', 'leave'])],
        ]);
        $t->fill($data)->save();
        if (isset($data['name'])) User::where('teacher_id', $t->id)->update(['name' => $t->name]);
        return response()->json(['teacher' => $t->toApp()]);
    }

    private function workspaceRules(bool $head): array
    {
        $rules = [
            'version' => 'required|integer|min:0',
            'draft' => 'sometimes|nullable|array',
            'draft.assign' => 'present_with:draft|array',
            'draft.routines' => 'present_with:draft|array',
            'draft.duties' => 'present_with:draft|array',
            'submitted' => 'sometimes|array',
            'suggestions' => 'sometimes|array|max:500',
            'suggestions.*.id' => 'required|string|max:64',
            'suggestions.*.text' => 'required|string|max:1000',
            // every field needs a rule: Laravel keeps only validated keys of list items
            'suggestions.*.kind' => 'nullable|string|max:20',
            'suggestions.*.status' => 'nullable|string|max:20',
            'suggestions.*.target' => 'nullable|array',
            'suggestions.*.at' => 'nullable|string|max:40',
            'suggestions.*.doneAt' => 'nullable|string|max:40',
        ];
        if ($head) $rules['liveDuties'] = 'sometimes|nullable|array|max:200';
        return $rules;
    }

    private function save(AdminWorkspace $w, array $data, string $role): void
    {
        foreach (['draft' => 'draft', 'submitted' => 'submitted', 'suggestions' => 'suggestions', 'liveDuties' => 'live_duties'] as $in => $col) {
            if (array_key_exists($in, $data)) $w->{$col} = $data[$in];
        }
        $w->version = $w->version + 1;
        $w->updated_by = $role;
        $w->save();
    }

    private function stale(AdminWorkspace $w)
    {
        return response()->json([
            'message' => 'Someone else saved changes a moment ago. The latest version has been loaded; please check and try again.',
            'workspace' => $w->toApp(),
        ], 409);
    }

    // PUT /api/admin/workspace { version, draft?, submitted?, suggestions?, liveDuties? (head) }
    public function saveWorkspace(Request $r)
    {
        $u = $r->user();
        $this->requireRole($u, 'admin', 'coordinator');
        if (strlen($r->getContent()) > 2_000_000) return response()->json(['message' => 'The routine data is too large to save.'], 413);
        $data = $r->validate($this->workspaceRules($u->role === 'admin'));
        return DB::transaction(function () use ($data, $u) {
            $w = AdminWorkspace::current(true);
            if ($w->version !== (int) $data['version']) return $this->stale($w);
            $this->save($w, $data, $u->role);
            return response()->json(['workspace' => $w->toApp()]);
        });
    }

    // POST /api/admin/apply { version, offerings: [...], workspace: { draft?, submitted?, suggestions?, liveDuties? } }
    // Each offering item is the approved state of one course for one batch.
    public function apply(Request $r)
    {
        $this->requireRole($r->user(), 'admin');
        $data = $r->validate([
            'version' => 'required|integer|min:0',
            'offerings' => 'present|array|max:200',
            'offerings.*.code' => 'required|string|max:16',
            'offerings.*.title' => 'required|string|max:160',
            'offerings.*.type' => ['required', Rule::in(['theory', 'lab'])],
            'offerings.*.courseId' => 'required|string|max:16',
            'offerings.*.batchId' => 'required|string|exists:batches,id',
            'offerings.*.session' => 'required|string|max:16',
            'offerings.*.year' => 'required|integer|between:1,4',
            'offerings.*.term' => 'required|integer|between:1,2',
            'offerings.*.teachers' => 'present|array|max:6',
            'offerings.*.teachers.*' => 'string|distinct|exists:teachers,id',
            'offerings.*.parts' => 'nullable|array',
            'offerings.*.parts.p1' => 'nullable|string|exists:teachers,id',
            'offerings.*.parts.p2' => 'nullable|string|exists:teachers,id',
            'offerings.*.routine' => 'present|array|max:40',
            'offerings.*.routine.*.group' => ['required', Rule::in(self::GROUPS)],
            'offerings.*.routine.*.day' => 'required|integer|between:0,6',
            'offerings.*.routine.*.period' => 'required|integer|between:1,9',
            'offerings.*.routine.*.length' => 'required|integer|between:1,3',
            'offerings.*.routine.*.by' => ['nullable', Rule::in(['p1', 'p2', 'both'])],
            'offerings.*.routine.*.room' => 'nullable|string|max:32',
            'offerings.*.routine.*.alt' => ['nullable', Rule::in(self::GROUPS)],
            'workspace' => 'present|array',
        ] + collect($this->workspaceRules(true))->except('version')->mapWithKeys(fn ($v, $k) => ["workspace.$k" => $v])->all());

        return DB::transaction(function () use ($data, $r) {
            $w = AdminWorkspace::current(true);
            if ($w->version !== (int) $data['version']) return $this->stale($w);

            foreach ($data['offerings'] as $item) {
                $teachers = array_values(array_unique($item['teachers']));
                $routine = array_map(fn ($s) => self::slot($s), $item['routine']);
                $o = Offering::where('code', $item['code'])->where('batch_id', $item['batchId'])->where('session', $item['session'])->where('archived', false)->first();
                if (! $o && ! $teachers) continue; // nothing to run yet
                $o = $o ?? new Offering([
                    'id' => 'o' . Str::lower(Str::random(10)),
                    'code' => $item['code'], 'title' => $item['title'], 'type' => $item['type'], 'course_id' => $item['courseId'],
                    'batch_id' => $item['batchId'], 'session' => $item['session'], 'year' => $item['year'], 'term' => $item['term'],
                    'extra_rolls' => [], 'proposed_at' => now(), 'archived' => false,
                ]);
                $o->teacher_ids = $teachers;
                // the teachers' own Part 1 / Part 2 choice stays while both still teach it
                if ($item['type'] === 'theory') {
                    $o->parts = $o->parts ?: ($item['parts'] ?? null);
                    $o->parts = $o->partsOrDefault();
                } else {
                    $o->parts = null;
                }
                $o->routine = $routine;
                $o->status = $teachers ? 'approved' : 'changes';
                $o->head_note = $teachers ? '' : 'No teacher is assigned. Assign a teacher.';
                $o->reviewed_at = now();
                $o->save();
            }
            Roster::flush();
            $this->save($w, $data['workspace'] ?? [], 'admin');
            return response()->json([
                'workspace' => $w->toApp(),
                'offerings' => Offering::orderBy('id')->get()->map->toApp()->values(),
            ]);
        });
    }
}
