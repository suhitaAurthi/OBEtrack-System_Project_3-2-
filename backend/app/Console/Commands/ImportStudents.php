<?php

namespace App\Console\Commands;

use App\Models\Batch;
use App\Models\User;
use App\Support\Roster;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * Enters a batch's real student list:
 *
 *   php artisan obe:import-students 2K22 path\to\students.csv
 *
 * The file has one student per line: roll, name (a header line is skipped;
 * Excel → Save As → CSV works). Rolls must belong to the batch (2K22 →
 * 2207xxx). Existing students are updated, new ones added with a login:
 * username = roll, password = "student" + the roll's last three digits
 * (2207021 → student021). Existing logins keep their password; set them
 * with php artisan obe:student-passwords 2K22. Section and lab group
 * follow the roll (Section A = 001-060, A1 = 001-030 …, config/obe.php).
 * With --replace, students of the batch who are not in the file are removed.
 * With --set-passwords, students who already had a login get the same kind
 * of password too.
 */
class ImportStudents extends Command
{
    protected $signature = 'obe:import-students {batch} {file} {--replace : remove the batch\'s students missing from the file} {--set-passwords : also set every listed student\'s password to student + last three digits of the roll}';
    protected $description = 'Import a batch\'s student list (roll, name) from a CSV file';

    public function handle(): int
    {
        $batch = Batch::find(strtoupper($this->argument('batch')));
        if (! $batch) {
            $this->error('No batch ' . $this->argument('batch') . '.');
            return self::FAILURE;
        }
        $path = $this->argument('file');
        if (! is_readable($path)) {
            $this->error("Cannot read {$path}.");
            return self::FAILURE;
        }

        $rows = [];
        $bad = [];
        $fh = fopen($path, 'r');
        $line = 0;
        while (($cols = fgetcsv($fh)) !== false) {
            $line++;
            $cols = array_map(fn ($c) => trim(preg_replace('/^\xEF\xBB\xBF/', '', (string) $c)), $cols);
            if (count(array_filter($cols, 'strlen')) === 0) continue;
            $roll = preg_replace('/\D/', '', $cols[0] ?? '');
            $name = preg_replace('/\s+/', ' ', $cols[1] ?? '');
            if ($line === 1 && ! preg_match('/^\d{7}$/', $roll)) continue; // header
            if (! preg_match('/^\d{7}$/', $roll) || ! str_starts_with($roll, $batch->roll_prefix) || $name === '') {
                $bad[] = "line {$line}: " . implode(', ', $cols);
                continue;
            }
            $rows[$roll] = $name;
        }
        fclose($fh);
        if ($bad) {
            $this->error('These lines are not "roll, name" of a ' . $batch->id . ' student (rolls start with ' . $batch->roll_prefix . '):');
            foreach ($bad as $b) $this->line('  ' . $b);
            $this->error('Nothing imported. Fix the file and run again.');
            return self::FAILURE;
        }
        if (! $rows) {
            $this->error('The file has no students.');
            return self::FAILURE;
        }

        $removed = 0;
        DB::transaction(function () use ($batch, $rows, &$removed) {
            foreach ($rows as $roll => $name) {
                DB::table('students')->updateOrInsert(['roll' => (string) $roll], ['name' => $name, 'batch_id' => $batch->id]);
                $u = User::where('username', (string) $roll)->first();
                if ($u) {
                    $u->update(['name' => $name, 'role' => 'student', 'roll' => (string) $roll]);
                    if ($this->option('set-passwords')) $u->forceFill(['password' => Hash::make(StudentPasswords::passwordOf((string) $roll))])->save();
                }
                else User::create(['name' => $name, 'username' => (string) $roll, 'role' => 'student', 'roll' => (string) $roll, 'password' => Hash::make(StudentPasswords::passwordOf((string) $roll))]);
            }
            if ($this->option('replace')) {
                $gone = DB::table('students')->where('batch_id', $batch->id)->whereNotIn('roll', array_map('strval', array_keys($rows)))->pluck('roll');
                DB::table('users')->where('role', 'student')->whereIn('username', $gone)->delete();
                $removed = DB::table('students')->whereIn('roll', $gone)->delete();
            }
            $batch->size = DB::table('students')->where('batch_id', $batch->id)->count();
            $batch->save();
        });
        Roster::flush();
        $this->info(count($rows) . " students imported into {$batch->id}" . ($removed ? ", {$removed} removed" : '') . ". The batch now has {$batch->size}.");
        $this->line('New students sign in with their roll and "student" + the last three digits (2207021 → student021).');
        return self::SUCCESS;
    }
}
