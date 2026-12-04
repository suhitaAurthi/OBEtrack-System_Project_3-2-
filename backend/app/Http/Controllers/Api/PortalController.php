<?php

namespace App\Http\Controllers\Api;

use App\Models\ActivityEntry;
use App\Models\DeptNotice;
use App\Models\Offering;
use App\Models\Setting;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Head and coordinator portals: department notices, OBE and workload
 * targets, the OBE checklist of each course and the activity log.
 */
class PortalController extends ApiController
{
    /** Department targets (screens/admin/SettingsScreen.js), with their allowed ranges. */
    public const TARGETS = [
        'coPassMark' => [55, 30, 90],
        'attainmentTarget' => [60, 30, 100],
        'attendanceEligibility' => [60, 40, 90],
        'attendanceWarning' => [65, 40, 95],
        'maxTeacherLoad' => [12, 4, 30],
    ];

    public static function targets(): array
    {
        $saved = Setting::get('obe_targets') ?: [];
        $out = [];
        foreach (self::TARGETS as $key => [$default]) $out[$key] = isset($saved[$key]) ? (int) $saved[$key] : $default;
        return $out;
    }

    /** How the log names a person: Head, Coordinator or the teacher's name. */
    public static function actorOf(User $u): string
    {
        if ($u->isAdmin()) return 'Head';
        if ($u->isCoordinator()) return 'Coordinator';
        return optional(Teacher::find($u->actingTeacherId()))->name ?? $u->name ?? 'Teacher';
    }

    // POST /api/dept-notices
    public function postNotice(Request $r)
    {
        $u = $r->user();
        $this->requireRole($u, 'admin', 'coordinator');
        $data = $r->validate([
            'title' => 'required|string|max:160',
            'body' => 'required|string|max:5000',
            'audience' => 'required|string|max:255',
            'pinned' => 'sometimes|boolean',
            'to' => 'required|array',
            'to.kind' => ['required', Rule::in(['everyone', 'teachers', 'students', 'batch', 'teachers_list'])],
            'to.batch' => 'required_if:to.kind,batch|nullable|string|max:20',
            'to.teacherIds' => 'required_if:to.kind,teachers_list|array',
            'to.teacherIds.*' => 'string|max:40',
        ]);
        $to = ['kind' => $data['to']['kind']];
        if ($to['kind'] === 'batch') $to['batch'] = $data['to']['batch'];
        if ($to['kind'] === 'teachers_list') $to['teacherIds'] = array_values(array_unique($data['to']['teacherIds']));
        $n = DeptNotice::create([
            'title' => trim($data['title']),
            'body' => trim($data['body']),
            'audience' => $data['audience'],
            'to' => $to,
            'pinned' => (bool) ($data['pinned'] ?? false),
            'posted_by' => self::actorOf($u),
        ]);
        return response()->json(['notice' => $n->toApp()], 201);
    }

    // PATCH /api/dept-notices/{id}  { pinned }
    public function updateNotice(Request $r, string $id)
    {
        $this->requireRole($r->user(), 'admin', 'coordinator');
        $n = DeptNotice::findOrFail($id);
        $data = $r->validate(['pinned' => 'required|boolean']);
        $n->update(['pinned' => $data['pinned']]);
        return response()->json(['notice' => $n->toApp()]);
    }

    // DELETE /api/dept-notices/{id}
    public function deleteNotice(Request $r, string $id)
    {
        $this->requireRole($r->user(), 'admin', 'coordinator');
        DeptNotice::whereKey($id)->delete();
        return response()->json(['ok' => true]);
    }

    // PUT /api/admin/targets
    public function saveTargets(Request $r)
    {
        $this->requireRole($r->user(), 'admin');
        $rules = [];
        foreach (self::TARGETS as $key => [, $min, $max]) $rules[$key] = "required|integer|min:$min|max:$max";
        $data = $r->validate($rules);
        if ($data['attendanceWarning'] < $data['attendanceEligibility']) {
            return response()->json(['message' => 'The warning level should be at or above exam eligibility.'], 422);
        }
        Setting::put('obe_targets', $data);
        return response()->json(['targets' => self::targets()]);
    }

    // PUT /api/offerings/{id}/checklist  { key, done }
    public function setChecklist(Request $r, string $id)
    {
        $u = $r->user();
        $o = Offering::findOrFail($id);
        $data = $r->validate(['key' => ['required', Rule::in(Offering::CHECKLIST)], 'done' => 'required|boolean']);
        $key = $data['key'];
        if (in_array($key, Offering::CHECKLIST_HEAD, true)) {
            if (! $u->isAdmin()) $this->deny('Only the head approves the CO-PO mapping.');
        } elseif (! $u->isAdmin() && ! $this->teaches($u, $o)) {
            $this->deny('Only the teachers of this course can tick its checklist.');
        }
        $list = $o->checklist ?? [];
        $was = (bool) ($list[$key]['done'] ?? false);
        $list[$key] = ['done' => $data['done'], 'by' => self::actorOf($u), 'at' => now()->toIso8601String()];
        $o->checklist = $list;
        $o->save();
        $entry = null;
        if ($was !== $data['done']) {
            $label = [
                'outline' => 'course outline and COs', 'mapping' => 'CO-PO mapping', 'plan' => 'assessment plan',
                'marks' => 'marks with CO tags', 'scripts' => 'answer scripts', 'feedback' => 'student feedback', 'report' => 'course-end report',
            ][$key];
            $text = $key === 'mapping'
                ? ($data['done'] ? "Approved CO-PO mapping for {$o->code}" : "Withdrew approval of CO-PO mapping for {$o->code}")
                : ($data['done'] ? "Marked {$label} done for {$o->code}" : "Marked {$label} not done for {$o->code}");
            $entry = ActivityEntry::record(self::actorOf($u), $text, $u->id)->toApp();
        }
        return response()->json(['offering' => $o->toApp(), 'entry' => $entry]);
    }

    // POST /api/admin/activity  { text }
    public function logActivity(Request $r)
    {
        $u = $r->user();
        $this->requireRole($u, 'admin', 'coordinator');
        $data = $r->validate(['text' => 'required|string|max:500']);
        $a = ActivityEntry::record(self::actorOf($u), $data['text'], $u->id);
        return response()->json(['entry' => $a->toApp()], 201);
    }
}
