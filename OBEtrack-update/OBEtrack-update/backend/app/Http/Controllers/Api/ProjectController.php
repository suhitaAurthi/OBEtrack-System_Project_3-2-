<?php

namespace App\Http\Controllers\Api;

use App\Models\ProjectCourse;
use App\Models\ProjectDocument;
use App\Models\ProjectMark;
use App\Models\ProjectTeam;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Validation\Rule;

/**
 * Project / thesis courses: supervisor rubric marks, the team's GitHub link,
 * and proposal / final report uploads (kept privately, opened through a
 * short-lived signed link).
 */
class ProjectController extends ApiController
{
    private function teamOfStudent(User $u, string $courseId): ProjectTeam
    {
        $this->requireRole($u, 'student');
        $team = ProjectTeam::where('project_course_id', $courseId)->whereJsonContains('members', $u->roll)->first();
        if (! $team) $this->deny('You are not in a team of this project course.');
        return $team;
    }

    private function canSeeTeam(User $u, ProjectTeam $t): bool
    {
        if ($u->isAdmin() || $u->isCoordinator()) return true;
        if ($u->isStudent()) return $t->hasMember($u->roll);
        return $t->supervisor_id !== null && $t->supervisor_id === $u->actingTeacherId();
    }

    // PUT /api/projects/{courseId}/marks/{roll} { marks: { criterion: number|null } }
    public function marks(Request $r, string $courseId, string $roll)
    {
        $u = $r->user();
        $course = ProjectCourse::findOrFail($courseId);
        $team = ProjectTeam::where('project_course_id', $courseId)->whereJsonContains('members', $roll)->first();
        if (! $team || ! ($u->isAdmin() || ($team->supervisor_id && $team->supervisor_id === $u->actingTeacherId()))) {
            $this->deny('Only the team\'s supervisor can mark this student.');
        }
        $rubric = collect($course->rubric)->keyBy('key');
        $data = $r->validate(['marks' => 'required|array']);
        foreach ($data['marks'] as $key => $v) {
            if (! $rubric->has($key)) return response()->json(['message' => "Unknown criterion '$key'."], 422);
            if ($v !== null && (! is_numeric($v) || $v < 0 || $v > $rubric[$key]['max'])) {
                return response()->json(['message' => "{$rubric[$key]['label']} is out of {$rubric[$key]['max']}."], 422);
            }
        }
        $row = ProjectMark::where(['project_course_id' => $courseId, 'roll' => $roll])->first();
        $marks = array_merge($row->marks ?? [], $data['marks']);
        $marks = array_filter($marks, fn ($v) => $v !== null);
        ProjectMark::query()->updateOrInsert(['project_course_id' => $courseId, 'roll' => $roll], ['marks' => json_encode((object) $marks), 'updated_at' => now(), 'created_at' => $row->created_at ?? now()]);
        return response()->json(['marks' => (object) $marks]);
    }

    // PUT /api/projects/{courseId}/github { url } (team member)
    public function github(Request $r, string $courseId)
    {
        $team = $this->teamOfStudent($r->user(), $courseId);
        $data = $r->validate(['url' => ['nullable', 'string', 'max:200', 'regex:#^https://(www\.)?github\.com/[A-Za-z0-9_.\-]+/[A-Za-z0-9_.\-]+/?$#']], ['url.regex' => 'Use the repository address, e.g. https://github.com/owner/repo']);
        $team->github_url = $data['url'] ?: null;
        $team->save();
        return response()->json(['github' => $team->github_url]);
    }

    // POST /api/projects/{courseId}/documents (multipart: kind, file) (team member)
    public function upload(Request $r, string $courseId)
    {
        $team = $this->teamOfStudent($r->user(), $courseId);
        $data = $r->validate([
            'kind' => ['required', Rule::in(['proposal', 'report'])],
            'file' => 'required|file|max:' . config('obe.max_document_kb') . '|mimes:pdf,doc,docx',
        ], ['file.mimes' => 'Upload a PDF or Word file.', 'file.max' => 'The file is larger than ' . round(config('obe.max_document_kb') / 1024) . ' MB.']);
        $file = $data['file'];
        $path = $file->store("project-docs/{$courseId}/team-{$team->team_no}", 'local');
        $doc = ProjectDocument::create([
            'project_team_id' => $team->id,
            'kind' => $data['kind'],
            'original_name' => mb_substr($file->getClientOriginalName(), 0, 200),
            'path' => $path,
            'mime' => $file->getMimeType() ?: 'application/octet-stream',
            'size' => $file->getSize(),
            'sha256' => hash_file('sha256', $file->getRealPath()),
            'uploaded_by' => $r->user()->roll,
        ]);
        return response()->json(['document' => $doc->toApp(), 'teamKey' => $team->key()], 201);
    }

    // GET /api/projects/documents/{id}/link → a signed link valid for 30 minutes
    public function link(Request $r, int $id)
    {
        $doc = ProjectDocument::with('team')->findOrFail($id);
        if (! $this->canSeeTeam($r->user(), $doc->team)) $this->deny();
        return response()->json(['url' => URL::temporarySignedRoute('project-docs.download', now()->addMinutes(30), ['doc' => $doc->id]), 'name' => $doc->original_name]);
    }

    // GET /project-docs/{doc}?signature=… (web route, signed)
    public function download(int $doc)
    {
        $d = ProjectDocument::findOrFail($doc);
        abort_unless(Storage::disk('local')->exists($d->path), 404);
        return Storage::disk('local')->download($d->path, $d->original_name, ['Content-Type' => $d->mime]);
    }
}
