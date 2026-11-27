<?php

namespace App\Http\Controllers\Api;

use App\Models\Feedback;
use App\Models\FeedbackGiven;
use App\Models\Offering;
use App\Models\StudentNotice;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StudentController extends ApiController
{
    // POST /api/feedback { offeringId, teacherId, ratings: {key: 1-5}, comment }
    public function feedback(Request $r)
    {
        $u = $r->user();
        $this->requireRole($u, 'student');
        $data = $r->validate([
            'offeringId' => 'required|string',
            'teacherId' => 'required|string',
            'ratings' => 'required|array|min:1|max:12',
            'ratings.*' => 'required|integer|between:1,5',
            'comment' => 'nullable|string|max:1000',
        ]);
        $o = Offering::findOrFail($data['offeringId']);
        if (! $this->enrolledOfferings($u->roll)->contains('id', $o->id)) $this->deny('You are not enrolled in this course.');
        if (! $o->taughtBy($data['teacherId'])) $this->deny('This teacher does not teach the course.');
        $given = FeedbackGiven::where(['roll' => $u->roll, 'offering_id' => $o->id, 'teacher_id' => $data['teacherId']])->exists();
        if ($given) return response()->json(['message' => 'You have already given feedback for this teacher in this course.'], 409);
        DB::transaction(function () use ($u, $o, $data) {
            // Two separate rows on purpose: the answer never carries the roll.
            Feedback::create(['offering_id' => $o->id, 'teacher_id' => $data['teacherId'], 'ratings' => $data['ratings'], 'comment' => trim($data['comment'] ?? '')]);
            FeedbackGiven::create(['roll' => $u->roll, 'offering_id' => $o->id, 'teacher_id' => $data['teacherId']]);
        });
        return response()->json(['ok' => true], 201);
    }

    // GET /api/notices
    public function notices(Request $r)
    {
        $this->requireRole($r->user(), 'student');
        return response()->json(['notices' => StudentNotice::where('roll', $r->user()->roll)->latest()->limit(50)->get()->map->toApp()]);
    }

    // POST /api/notices/read { ids?: [] } — all when no ids
    public function readNotices(Request $r)
    {
        $this->requireRole($r->user(), 'student');
        $q = StudentNotice::where('roll', $r->user()->roll)->whereNull('read_at');
        if (is_array($r->input('ids'))) $q->whereIn('id', $r->input('ids'));
        $q->update(['read_at' => now()]);
        return response()->json(['ok' => true]);
    }
}
