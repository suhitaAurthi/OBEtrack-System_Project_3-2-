<?php

namespace App\Http\Controllers\Api;

use App\Models\ActivityEntry;
use App\Models\AdminWorkspace;
use App\Models\AttendanceWarning;
use App\Models\ClassSession;
use App\Models\CourseBook;
use App\Models\DeptNotice;
use App\Models\Feedback;
use App\Models\FeedbackGiven;
use App\Models\Offering;
use App\Models\ProjectMark;
use App\Models\ProjectTeam;
use App\Models\Setting;
use App\Models\Student;
use App\Models\StudentNotice;
use App\Models\Teacher;
use App\Support\BookView;
use Illuminate\Http\Request;

/**
 * GET /api/bootstrap — everything the signed-in user may see, in the shapes
 * the app's contexts use. Scoped by role:
 *   admin / coordinator  all offerings, books, feedback, project marks
 *   teacher              books + attendance of their own courses, their own
 *                        feedback, the teams they supervise
 *   student              own courses only; books trimmed to published tests
 *                        and their own marks (+ class aggregates); own
 *                        attendance marks; own project; own notices
 */
class BootstrapController extends ApiController
{
    public function show(Request $r)
    {
        $u = $r->user();
        $isStudent = $u->isStudent();
        $teachers = Teacher::orderBy('id')->get()->map(fn ($t) => $t->toApp(! $isStudent));
        $offerings = Offering::orderBy('id')->get();
        $out = [
            'faculty' => $teachers,
            'coordinatorId' => Setting::get('coordinator_id'),
            'offerings' => ($isStudent ? $offerings->where('status', 'approved') : $offerings)->map->toApp()->values(),
            'obeTargets' => PortalController::targets(),
            'deptNotices' => $this->deptNotices($u),
        ];

        if ($isStudent) {
            $mine = $this->enrolledOfferings($u->roll);
            $bookIds = $mine->map->bookId()->unique()->values();
            $out['books'] = (object) CourseBook::whereIn('id', $bookIds)->get()->mapWithKeys(fn ($b) => [$b->id => BookView::forStudent($b->book(), $u->roll)])->all();
            $out['sessions'] = ClassSession::whereIn('offering_id', $mine->pluck('id'))->get()->map(fn ($s) => $s->toApp($u->roll))->values();
            $out['warnings'] = AttendanceWarning::whereIn('offering_id', $mine->pluck('id'))->get()
                ->filter(fn ($w) => in_array($u->roll, array_map('strval', $w->rolls ?? []), true))->map(fn ($w) => $w->toApp($u->roll))->values();
            $out['notices'] = StudentNotice::where('roll', $u->roll)->latest()->limit(50)->get()->map->toApp();
            $out['feedback'] = [];
            $out['feedbackGiven'] = (object) FeedbackGiven::where('roll', $u->roll)->get()->mapWithKeys(fn ($g) => ["{$g->roll}|{$g->offering_id}|{$g->teacher_id}" => true])->all();
            $teams = ProjectTeam::whereJsonContains('members', $u->roll)->get();
            $out['projectMarks'] = $this->projectMarks($teams, $u->roll);
            $out['projectInfo'] = $this->projectInfo($teams);
            return response()->json($out);
        }

        $teacherId = $u->actingTeacherId();
        $all = $u->isAdmin() || $u->isCoordinator();
        $taught = $offerings->filter(fn (Offering $o) => $o->status === 'approved' && $o->taughtBy($teacherId));
        $bookIds = ($all ? $offerings->where('status', 'approved') : $taught)->map->bookId()->unique()->values();
        $out['books'] = (object) CourseBook::whereIn('id', $bookIds)->get()->mapWithKeys(fn ($b) => [$b->id => $b->book() + ['version' => $b->version]])->all();
        $out['sessions'] = ClassSession::whereIn('offering_id', $taught->pluck('id'))->get()->map->toApp()->values();
        $out['warnings'] = AttendanceWarning::whereIn('offering_id', $taught->pluck('id'))->get()->map->toApp()->values();
        $out['feedback'] = ($all ? Feedback::query() : Feedback::where('teacher_id', $teacherId))->get()->map->toApp()->values();
        $out['feedbackGiven'] = (object) [];
        $teams = $all ? ProjectTeam::all() : ProjectTeam::where('supervisor_id', $teacherId)->get();
        $out['projectMarks'] = $this->projectMarks($teams);
        $out['projectInfo'] = $this->projectInfo($teams);
        // head and coordinator portals: the coordinator's working copy
        if ($all) {
            $out['adminWorkspace'] = AdminWorkspace::current()->toApp();
            $out['activity'] = ActivityEntry::orderByDesc('id')->limit(300)->get()->map->toApp()->values();
        }
        return response()->json($out);
    }

    // Department notices meant for this login, pinned first, newest first.
    private function deptNotices($u)
    {
        $batch = $u->isStudent() ? optional(Student::find($u->roll))->batch_id : null;
        return DeptNotice::orderByDesc('pinned')->orderByDesc('id')->limit(100)->get()
            ->filter(fn (DeptNotice $n) => $n->isFor($u, $batch))->map->toApp()->values();
    }

    // { courseId: { roll: { criterion: marks } } }
    private function projectMarks($teams, ?string $onlyRoll = null)
    {
        $rolls = $onlyRoll ? [$onlyRoll] : $teams->flatMap(fn ($t) => $t->members)->all();
        $courses = $teams->pluck('project_course_id')->unique();
        $out = [];
        foreach (ProjectMark::whereIn('project_course_id', $courses)->whereIn('roll', $rolls)->get() as $m) {
            $out[$m->project_course_id][$m->roll] = (object) $m->marks;
        }
        return (object) $out;
    }

    // { "p1|7": { github, documents: [...] } }
    private function projectInfo($teams)
    {
        $out = [];
        foreach ($teams->load('documents') as $t) {
            $out[$t->key()] = ['github' => $t->github_url, 'documents' => $t->documents->sortByDesc('id')->map->toApp()->values()];
        }
        return (object) $out;
    }
}
