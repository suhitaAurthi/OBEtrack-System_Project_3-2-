<?php

namespace App\Http\Controllers\Api;

use App\Models\AttendanceWarning;
use App\Models\ClassSession;
use App\Models\Offering;
use App\Models\StudentNotice;
use App\Services\AttendanceAlerts;
use App\Services\ExpoPush;
use App\Support\AttendanceStats;
use App\Support\Roster;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Class days and attendance sheets (README → "Attendance backend").
 * Same rules as the app: only the course's teachers; rolls must be on the
 * course list; no duplicate class day; no edits after the 7-day window.
 * Every submitted sheet runs the automatic attendance alerts.
 */
class AttendanceController extends ApiController
{
    private function offeringForTeacher(Request $r, string $id): Offering
    {
        $o = Offering::findOrFail($id);
        if (! $this->teaches($r->user(), $o)) $this->deny('You do not teach this course.');
        if ($o->archived) $this->deny('This course is from an earlier term.');
        return $o;
    }

    private function locked(string $date): bool
    {
        return Carbon::parse($date)->startOfDay()->diffInDays(now()->startOfDay(), false) > config('obe.edit_window_days');
    }

    // POST /api/offerings/{id}/class-sessions
    public function create(Request $r, string $id)
    {
        $o = $this->offeringForTeacher($r, $id);
        $groups = $o->type === 'lab' ? ['A1', 'A2', 'B1', 'B2'] : ['A', 'B'];
        $data = $r->validate([
            'id' => 'nullable|string|max:80|regex:/^[A-Za-z0-9_\-]+$/',
            'group' => ['required', Rule::in($groups)],
            'date' => 'required|date_format:Y-m-d',
            'period' => 'required|integer|between:1,9',
            'length' => 'required|integer|between:1,3',
            'weight' => 'required|integer|between:1,3',
            'topic' => 'nullable|string|max:200',
        ]);
        if ($this->locked($data['date'])) return response()->json(['message' => 'Class days older than ' . config('obe.edit_window_days') . " days can't be added from the app."], 422);
        if (ClassSession::where(['offering_id' => $o->id, 'group' => $data['group'], 'date' => $data['date'], 'period' => $data['period']])->exists()) {
            return response()->json(['message' => 'This section already has a class of this course at that time.'], 409);
        }
        $s = ClassSession::create([
            'id' => $data['id'] ?? ('cs-' . bin2hex(random_bytes(8))),
            'offering_id' => $o->id, 'group' => $data['group'], 'date' => $data['date'], 'period' => $data['period'],
            'length' => $data['length'], 'weight' => $data['weight'], 'topic' => $data['topic'] ?? '',
            'records' => null, 'created_by' => $r->user()->actingTeacherId(),
        ]);
        return response()->json(['session' => $s->toApp()], 201);
    }

    // DELETE /api/class-sessions/{id} (only before any attendance is in)
    public function destroy(Request $r, string $id)
    {
        $s = ClassSession::findOrFail($id);
        $this->offeringForTeacher($r, $s->offering_id);
        if ($s->records !== null) $this->deny('This class day already has attendance.');
        $s->delete();
        return response()->json(['ok' => true]);
    }

    // PUT /api/class-sessions/{id}/attendance { records: { roll: P|A|L }, at? }
    public function submit(Request $r, string $id)
    {
        $s = ClassSession::findOrFail($id);
        $o = $this->offeringForTeacher($r, $s->offering_id);
        if ($this->locked(substr((string) $s->date, 0, 10))) $this->deny('This sheet is locked (older than ' . config('obe.edit_window_days') . ' days).');
        $data = $r->validate(['records' => 'required|array|max:400', 'records.*' => ['required', Rule::in(['P', 'A', 'L'])], 'at' => 'nullable|string|max:32']);
        $sheet = collect(Roster::of($o))->filter(fn ($st) => Roster::inGroup($st, $s->group))->pluck('roll')->all();
        $unknown = array_diff(array_map('strval', array_keys($data['records'])), $sheet);
        if ($unknown) return response()->json(['message' => 'Not on this sheet: ' . implode(', ', array_slice($unknown, 0, 8))], 422);
        $at = $data['at'] ?? now()->format('Y-m-d\TH:i:s');
        $who = $r->user()->actingTeacherId();
        $first = $s->records === null;
        $s->records = array_map('strval', $data['records']);
        if ($first) { $s->taken_by = $who; $s->taken_at = $at; }
        else { $s->edited_by = $who; $s->edited_at = $at; }
        $s->save();
        $alerts = AttendanceAlerts::run($o);
        return response()->json(['session' => $s->toApp(), 'alerts' => $alerts, 'warnings' => AttendanceWarning::where('offering_id', $o->id)->get()->map->toApp()->values()]);
    }

    // POST /api/offerings/{id}/attendance-warnings { rolls } — the teacher's own warning
    public function warn(Request $r, string $id)
    {
        $o = $this->offeringForTeacher($r, $id);
        $data = $r->validate(['rolls' => 'required|array|min:1|max:400', 'rolls.*' => 'string']);
        $rolls = array_values(array_intersect(array_map('strval', $data['rolls']), Roster::rolls($o)));
        if (! $rolls) return response()->json(['message' => 'None of these students is on the course list.'], 422);
        $w = AttendanceWarning::create(['offering_id' => $o->id, 'rolls' => $rolls, 'sent_by' => $r->user()->actingTeacherId(), 'auto' => false, 'sent_at' => now()->format('Y-m-d\TH:i:s')]);
        $stats = AttendanceStats::compute(Roster::of($o), ClassSession::where('offering_id', $o->id)->get());
        foreach ($rolls as $roll) {
            $pct = $stats[$roll]['pct'] ?? null;
            $title = "{$o->code}: attendance warning";
            $body = "Your teacher sent an attendance warning" . ($pct !== null ? " — you are at {$pct}%" : '') . '. Below ' . config('obe.eligible_pct') . "% you can't sit the term final.";
            StudentNotice::create(['roll' => $roll, 'kind' => 'teacher_warning', 'offering_id' => $o->id, 'pct' => $pct, 'title' => $title, 'body' => $body]);
            ExpoPush::toRolls([$roll], $title, $body, ['type' => 'attendance', 'offeringId' => $o->id]);
        }
        return response()->json(['warning' => $w->toApp()], 201);
    }
}
