<?php

namespace App\Console\Commands;

use App\Models\Batch;
use App\Support\Roster;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Removes the demo records of one batch so that only real data is left for it:
 *
 *   php artisan obe:remove-demo 2K22
 *
 * First the whole database is saved to storage/app/private/backups/ (one JSON file),
 * then, for the batch:
 *   - its made-up students and their logins (real ones come from
 *     `php artisan obe:import-students`)
 *   - demo marks books, attendance days, attendance warnings and alerts,
 *     feedback, student notices
 *   - courses from earlier terms (all demo) and demo retake students
 *   - demo project teams, their marks and documents
 *   - made-up e-mails / designations of the teachers on the real routine
 * The batch's current courses, teachers and routine (the real ones) stay.
 * Other batches are not touched.
 */
class RemoveDemoData extends Command
{
    protected $signature = 'obe:remove-demo {batch : e.g. 2K22} {--force : do not ask before deleting}';
    protected $description = 'Back up the database, then remove one batch\'s demo records';

    public function handle(): int
    {
        $batchId = strtoupper($this->argument('batch'));
        $batch = Batch::find($batchId);
        if (! $batch) {
            $this->error("No batch {$batchId}.");
            return self::FAILURE;
        }

        $file = $this->backup($batchId);
        $this->info('Backup of the whole database: ' . Storage::disk('local')->path($file));

        if (! $this->option('force') && ! $this->confirm("Delete {$batchId}'s demo students, marks, attendance, feedback, notices and project teams?", false)) {
            $this->warn('Nothing deleted.');
            return self::SUCCESS;
        }

        $prefix = $batch->roll_prefix;
        $count = [];
        $docs = [];
        DB::transaction(function () use ($batchId, $prefix, &$count, &$docs) {
            $all = DB::table('offerings')->where('batch_id', $batchId)->pluck('id');
            $old = DB::table('offerings')->where('batch_id', $batchId)->where('archived', true)->pluck('id');

            $count['marks books'] = DB::table('course_books')->where('id', 'like', "%|{$batchId}")->delete();
            $count['attendance days'] = DB::table('class_sessions')->whereIn('offering_id', $all)->delete();
            $count['attendance warnings'] = DB::table('attendance_warnings')->whereIn('offering_id', $all)->delete();
            DB::table('attendance_alert_states')->whereIn('offering_id', $all)->delete();
            $count['feedback answers'] = DB::table('feedback')->whereIn('offering_id', $all)->delete();
            DB::table('feedback_given')->whereIn('offering_id', $all)->delete();
            $count['student notices'] = DB::table('student_notices')
                ->where(fn ($q) => $q->where('roll', 'like', "{$prefix}%")->orWhereIn('offering_id', $all))->delete();
            $count['earlier-term courses'] = DB::table('offerings')->whereIn('id', $old)->delete();
            DB::table('offerings')->where('batch_id', $batchId)->update(['extra_rolls' => json_encode([])]);

            $projects = DB::table('project_courses')->where('batch_id', $batchId)->pluck('id');
            $teams = DB::table('project_teams')->whereIn('project_course_id', $projects)->pluck('id');
            $docs = DB::table('project_documents')->whereIn('project_team_id', $teams)->pluck('path')->all();
            DB::table('project_documents')->whereIn('project_team_id', $teams)->delete();
            $count['project teams'] = DB::table('project_teams')->whereIn('id', $teams)->delete();
            DB::table('project_marks')->whereIn('project_course_id', $projects)->delete();

            $rolls = DB::table('students')->where('batch_id', $batchId)->pluck('roll');
            $users = DB::table('users')->where('role', 'student')->whereIn('username', $rolls)->pluck('id');
            DB::table('personal_access_tokens')->where('tokenable_type', 'App\\Models\\User')->whereIn('tokenable_id', $users)->delete();
            DB::table('push_tokens')->whereIn('user_id', $users)->delete();
            DB::table('users')->whereIn('id', $users)->delete();
            $count['students'] = DB::table('students')->where('batch_id', $batchId)->delete();
            DB::table('batches')->where('id', $batchId)->update(['size' => 0]);

            // teachers of the real routine: no made-up e-mail or designation
            $real = DB::table('offerings')->where('batch_id', $batchId)->pluck('teacher_ids')
                ->flatMap(fn ($ids) => json_decode($ids, true) ?: [])->unique()->values();
            $real = $real->merge(DB::table('teachers')->where('is_head', true)->pluck('id'))->unique();
            // (an address on the department's contact list is real even when it
            // looks like the old made-up one, e.g. nfs@cse.kuet.ac.bd)
            $listed = collect(json_decode(@file_get_contents(database_path('seeders/teachers_cse_kuet.json')), true)['teachers'] ?? [])
                ->pluck('email', 'id');
            foreach (DB::table('teachers')->whereIn('id', $real)->get() as $t) {
                $patch = [];
                if ($t->email === "{$t->id}@cse.kuet.ac.bd" && ($listed[$t->id] ?? null) !== $t->email) $patch['email'] = null;
                if ($t->designation === 'Faculty member') $patch['designation'] = null;
                if ($patch) DB::table('teachers')->where('id', $t->id)->update($patch);
                DB::table('users')->where('teacher_id', $t->id)->where('email', "{$t->id}@cse.kuet.ac.bd")->update(['email' => null]);
            }
        });
        foreach ($docs as $p) Storage::disk('local')->delete($p);
        Roster::flush();

        foreach ($count as $what => $n) $this->line(sprintf('  %-22s %d removed', $what, $n));
        $this->info("{$batchId} now holds only its real routine, courses and teachers. Import its students with:");
        $this->line("  php artisan obe:import-students {$batchId} path\\to\\students.csv");
        return self::SUCCESS;
    }

    /** Every table, every row, as JSON (storage/app/private/backups/…). */
    private function backup(string $batchId): string
    {
        $out = ['made' => now()->toIso8601String(), 'reason' => "before obe:remove-demo {$batchId}", 'tables' => []];
        $tables = array_map(fn ($r) => array_values((array) $r)[0], DB::select('SHOW TABLES'));
        foreach ($tables as $t) $out['tables'][$t] = DB::table($t)->get();
        $file = 'backups/obetrack-' . now()->format('Ymd-His') . "-before-remove-demo-{$batchId}.json";
        Storage::disk('local')->put($file, json_encode($out, JSON_UNESCAPED_UNICODE));
        return $file;
    }
}
