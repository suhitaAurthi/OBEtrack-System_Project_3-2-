<?php

namespace Database\Seeders;

use App\Models\Batch;
use App\Models\ClassSession;
use App\Models\CourseBook;
use App\Models\Feedback;
use App\Models\FeedbackGiven;
use App\Models\Offering;
use App\Models\ProjectCourse;
use App\Models\ProjectMark;
use App\Models\ProjectTeam;
use App\Models\Setting;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * The department demo: the same teachers, courses, marks, attendance,
 * feedback and projects as the app's offline demo (database/seeders/demo.json,
 * made by scripts/make-backend-seed.mjs). Dates are moved forward to today so
 * the demo never looks stale.
 *
 * Logins: admin / admin123 (head), coordinator / coord123,
 *         kamrul | shirin | jashim | anwar / teacher123, any roll / student123
 */
class DemoSeeder extends Seeder
{
    public function run(): void
    {
        $d = json_decode(file_get_contents(__DIR__ . '/demo.json'), true);
        $shift = Carbon::parse($d['baseDate'])->startOfDay()->diffInDays(now()->startOfDay(), false);
        $move = fn (?string $date) => $date ? Carbon::parse(substr($date, 0, 10))->addDays($shift)->toDateString() . substr($date, 10) : null;

        DB::transaction(function () use ($d, $move) {
            foreach ($d['batches'] as $b) {
                Batch::updateOrCreate(['id' => $b['id']], ['year_label' => $b['yearLabel'], 'roll_prefix' => $b['rollPrefix'], 'size' => $b['size'], 'year' => $b['year'], 'term' => $b['term']]);
            }
            foreach (array_chunk($d['students'], 200) as $chunk) {
                Student::upsert(array_map(fn ($s) => ['roll' => $s['roll'], 'name' => $s['name'], 'batch_id' => $s['batchId']], $chunk), ['roll'], ['name', 'batch_id']);
            }
            foreach ($d['faculty'] as $f) {
                Teacher::updateOrCreate(['id' => $f['id']], ['name' => $f['name'], 'designation' => $f['designation'], 'email' => $f['email'], 'phone' => $f['phone'] ?? null, 'username' => $f['username'], 'is_head' => ! empty($f['isHead'])]);
            }
            Setting::put('coordinator_id', $d['coordinatorId']);

            // Logins. One hash per password: hashing 480 students one by one would take minutes.
            $pw = config('obe.demo');
            $head = collect($d['faculty'])->firstWhere('isHead', true);
            $now = now();
            $users = [
                ['name' => $head['name'], 'username' => 'admin', 'role' => 'admin', 'teacher_id' => $head['id'], 'roll' => null, 'password' => Hash::make($pw['admin_password'])],
                ['name' => 'Course coordinator', 'username' => 'coordinator', 'role' => 'coordinator', 'teacher_id' => null, 'roll' => null, 'password' => Hash::make($pw['coordinator_password'])],
            ];
            $t = Hash::make($pw['teacher_password']);
            foreach ($d['faculty'] as $f) $users[] = ['name' => $f['name'], 'username' => $f['username'], 'role' => 'teacher', 'teacher_id' => $f['id'], 'roll' => null, 'password' => $t];
            $s = Hash::make($pw['student_password']);
            foreach ($d['students'] as $st) $users[] = ['name' => $st['name'], 'username' => $st['roll'], 'role' => 'student', 'teacher_id' => null, 'roll' => $st['roll'], 'password' => $s];
            foreach (array_chunk($users, 200) as $chunk) {
                User::upsert(array_map(fn ($u) => $u + ['created_at' => $now, 'updated_at' => $now], $chunk), ['username'], ['name', 'role', 'teacher_id', 'roll', 'password']);
            }

            foreach ($d['offerings'] as $o) {
                Offering::updateOrCreate(['id' => $o['id']], [
                    'code' => $o['code'], 'title' => $o['title'], 'type' => $o['type'], 'course_id' => $o['courseId'], 'batch_id' => $o['batchId'],
                    'session' => $o['session'], 'year' => $o['year'], 'term' => $o['term'], 'status' => $o['status'], 'archived' => ! empty($o['archived']),
                    'teacher_ids' => $o['teacherIds'], 'extra_rolls' => $o['extraRolls'] ?? [], 'routine' => $o['routine'] ?? [], 'head_note' => $o['headNote'] ?? '',
                ]);
            }

            foreach ($d['books'] as $id => $book) {
                foreach ($book['info'] ?? [] as $k => $info) {
                    if (! empty($info['date'])) $book['info'][$k]['date'] = $move($info['date']);
                }
                $b = CourseBook::firstOrNew(['id' => $id]);
                $b->fill(['course_id' => $book['courseId'], 'batch_id' => $book['batchId'], 'version' => 1]);
                $b->setBook($book);
                $b->save();
            }

            ClassSession::query()->delete();
            foreach (array_chunk($d['sessions'], 50) as $chunk) {
                ClassSession::insert(array_map(fn ($s) => [
                    'id' => $s['id'], 'offering_id' => $s['offeringId'], 'group' => $s['group'], 'date' => $move($s['date']), 'period' => $s['period'],
                    'length' => $s['length'], 'weight' => $s['weight'], 'topic' => $s['topic'] ?? '', 'records' => isset($s['records']) ? json_encode($s['records']) : null,
                    'created_by' => $s['createdBy'] ?? null, 'taken_by' => $s['takenBy'] ?? null, 'taken_at' => $move($s['takenAt'] ?? null),
                    'created_at' => $now, 'updated_at' => $now,
                ], $chunk));
            }

            Feedback::query()->delete();
            FeedbackGiven::query()->delete();
            foreach (array_chunk($d['feedback'], 100) as $chunk) {
                Feedback::insert(array_map(fn ($f) => ['offering_id' => $f['offeringId'], 'teacher_id' => $f['teacherId'], 'ratings' => json_encode($f['ratings']), 'comment' => $f['comment'] ?: null, 'created_at' => $now, 'updated_at' => $now], $chunk));
            }
            foreach (array_chunk($d['feedbackGiven'], 200) as $chunk) {
                FeedbackGiven::insert(array_map(function ($k) use ($now) {
                    [$roll, $off, $t] = explode('|', $k);
                    return ['roll' => $roll, 'offering_id' => $off, 'teacher_id' => $t, 'created_at' => $now, 'updated_at' => $now];
                }, $chunk));
            }

            foreach ($d['projectCourses'] as $p) {
                ProjectCourse::updateOrCreate(['id' => $p['id']], ['code' => $p['code'], 'title' => $p['title'], 'batch_id' => $p['batchId'], 'team_size' => $p['teamSize'], 'rubric' => $p['rubric']]);
            }
            foreach ($d['projectTeams'] as $t) {
                ProjectTeam::updateOrCreate(['project_course_id' => $t['courseId'], 'team_no' => $t['teamNo']], [
                    'label' => $t['label'], 'members' => $t['members'], 'supervisor_id' => $t['supervisorId'], 'topic_title' => $t['topic'], 'problem' => $t['problem'], 'github_url' => $t['github'],
                ]);
            }
            ProjectMark::query()->delete();
            $rows = [];
            foreach ($d['projectMarks'] as $courseId => $byRoll) {
                foreach ($byRoll as $roll => $marks) $rows[] = ['project_course_id' => $courseId, 'roll' => (string) $roll, 'marks' => json_encode((object) $marks), 'created_at' => $now, 'updated_at' => $now];
            }
            foreach (array_chunk($rows, 200) as $chunk) ProjectMark::insert($chunk);
        });
    }
}
