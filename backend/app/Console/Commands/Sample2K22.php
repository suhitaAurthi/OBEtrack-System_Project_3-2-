<?php

namespace App\Console\Commands;

use App\Models\CourseBook;
use App\Models\Offering;
use App\Models\Setting;
use App\Support\Roster;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Sample marks and attendance for 2K22, so every course's CO / PO / PEO
 * results, the teachers' marks sheets and attendance have data:
 *
 *   php artisan obe:sample-2k22            enter them
 *   php artisan obe:sample-2k22 --remove   take them out again
 *
 * From database/seeders/sample_2K22.json (made by scripts/make-sample-2k22.mjs
 * on the real routine and student list): the whole CO-PO workbook of each
 * course (class tests, assignment, attendance marks, term final; labs:
 * activities, quiz, viva) and every routine class from 6 Sep 2026.
 * Class tests, assignments and lab marks are published to students; the term
 * final is not. A course whose marks a teacher has already started is left
 * alone. --remove takes out only what this command entered and nobody has
 * changed since.
 */
class Sample2K22 extends Command
{
    protected $signature = 'obe:sample-2k22 {--remove : take the sample marks and attendance out again}';
    protected $description = 'Enter (or remove) sample marks and attendance for 2K22';

    public function handle(): int
    {
        return $this->option('remove') ? $this->remove() : $this->enter();
    }

    private function enter(): int
    {
        $d = json_decode(file_get_contents(database_path('seeders/sample_2K22.json')), true);
        // the generator's offering ids → this database's 2K22 offerings (by course code)
        $real = Offering::where('batch_id', $d['batchId'])->where('archived', false)->get()->keyBy('code');
        $idOf = [];
        foreach ($d['offerings'] as $o) {
            if (! isset($real[$o['code']])) {
                $this->error("{$o['code']} is not offered to {$d['batchId']} here. Run: php artisan db:seed --class=KuetRoutineSeeder");
                return self::FAILURE;
            }
            $idOf[$o['id']] = $real[$o['code']]->id;
        }

        $done = ['books' => [], 'sessions' => []];
        $skipped = [];
        $already = 0;
        $before = Setting::get('sample_2K22') ?: ['books' => [], 'sessions' => []];
        DB::transaction(function () use ($d, $idOf, $before, &$done, &$skipped, &$already) {
            foreach ($d['books'] as $id => $book) {
                $b = CourseBook::find($id);
                if ($b && ($before['books'][$id] ?? null) === md5($b->data)) {
                    $already++; // entered by this command before, unchanged
                    continue;
                }
                if ($b && $this->hasMarks($b->book())) {
                    $skipped[] = $id;
                    continue;
                }
                $b = $b ?? new CourseBook(['id' => $id]);
                $b->fill(['course_id' => $book['courseId'], 'batch_id' => $book['batchId'], 'version' => ($b->version ?? 0) + 1]);
                $b->setBook($book);
                $b->save();
                $done['books'][$id] = md5($b->data);
            }
            $now = now();
            foreach (array_chunk($d['sessions'], 50) as $chunk) {
                $rows = array_map(fn ($s) => [
                    'id' => $s['id'], 'offering_id' => $idOf[$s['offeringId']], 'group' => $s['group'], 'date' => $s['date'], 'period' => $s['period'],
                    'length' => $s['length'], 'weight' => $s['weight'], 'topic' => $s['topic'], 'records' => json_encode($s['records']),
                    'created_by' => $s['createdBy'], 'taken_by' => $s['takenBy'], 'taken_at' => $s['takenAt'], 'created_at' => $now, 'updated_at' => $now,
                ], $chunk);
                DB::table('class_sessions')->insertOrIgnore($rows);
            }
            $done['sessions'] = DB::table('class_sessions')->whereIn('id', array_column($d['sessions'], 'id'))->pluck('id')->all();
            Setting::put('sample_2K22', ['books' => $done['books'] + $before['books'], 'sessions' => $done['sessions']]);
        });
        Roster::flush();

        $this->info(count($done['books']) . ' courses got sample marks' . ($already ? " ({$already} already had them)" : '') . '; ' . count($done['sessions']) . ' class days of attendance are in.');
        foreach ($skipped as $id) $this->warn("  {$id}: a teacher has already entered marks, left as it is.");
        $this->line('Take them out again with: php artisan obe:sample-2k22 --remove');
        return self::SUCCESS;
    }

    private function remove(): int
    {
        $mine = Setting::get('sample_2K22');
        if (! $mine) {
            $this->info('No sample marks to remove.');
            return self::SUCCESS;
        }
        $kept = [];
        $books = 0;
        DB::transaction(function () use ($mine, &$kept, &$books) {
            foreach ($mine['books'] as $id => $hash) {
                $b = CourseBook::find($id);
                if (! $b) continue;
                if (md5($b->data) !== $hash) { $kept[] = $id; continue; } // a teacher changed it
                $b->delete();
                $books++;
            }
            DB::table('class_sessions')->whereIn('id', $mine['sessions'])->delete();
            Setting::put('sample_2K22', null);
        });
        $this->info("Removed the sample marks of {$books} courses and the sample attendance.");
        foreach ($kept as $id) $this->warn("  {$id}: changed by a teacher since, kept.");
        return self::SUCCESS;
    }

    private function hasMarks(array $book): bool
    {
        foreach (['ct', 'assign', 'secA', 'secB'] as $k) {
            foreach ($book['theory'][$k]['marks'] ?? [] as $row) {
                if (is_array($row) && array_filter($row, fn ($v) => $v !== null)) return true;
            }
        }
        foreach ($book['lab']['marks'] ?? [] as $m) {
            if (! empty(array_filter($m['act'] ?? [], fn ($v) => $v !== null)) || ($m['attn'] ?? null) !== null) return true;
        }
        return false;
    }
}
