<?php

namespace App\Console\Commands;

use App\Models\Batch;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * Gives every student of a batch a login with username = roll and
 * password = "student" + the roll's last three digits:
 *
 *   php artisan obe:student-passwords 2K22
 *
 *   2207001 → student001, 2207021 → student021, 2207121 → student121
 *
 * Writes straight into the users table: creates the login if a student has
 * none, and sets the password of existing ones (it replaces passwords the
 * students may have changed, so run it once, before they start using it).
 * The passwords are stored hashed, like every password in the system.
 */
class StudentPasswords extends Command
{
    protected $signature = 'obe:student-passwords {batch : e.g. 2K22} {--force : do not ask first}';
    protected $description = 'Set each student\'s login of a batch to roll / student + last three digits of the roll';

    public static function passwordOf(string $roll): string
    {
        return 'student' . substr($roll, -3);
    }

    public function handle(): int
    {
        $batch = Batch::find(strtoupper($this->argument('batch')));
        if (! $batch) {
            $this->error('No batch ' . $this->argument('batch') . '.');
            return self::FAILURE;
        }
        $students = DB::table('students')->where('batch_id', $batch->id)->orderBy('roll')->get(['roll', 'name']);
        if ($students->isEmpty()) {
            $this->error("{$batch->id} has no students yet. Import them first: php artisan obe:import-students {$batch->id} file.csv");
            return self::FAILURE;
        }
        if (! $this->option('force') && ! $this->confirm("Set the password of all {$students->count()} {$batch->id} students to student + last three digits of their roll?", true)) {
            $this->warn('Nothing changed.');
            return self::SUCCESS;
        }

        $created = 0;
        $updated = 0;
        DB::transaction(function () use ($students, &$created, &$updated) {
            foreach ($students as $st) {
                $hash = Hash::make(self::passwordOf($st->roll));
                $u = User::where('username', $st->roll)->first();
                if ($u) {
                    $u->forceFill(['password' => $hash, 'role' => 'student', 'roll' => $st->roll, 'name' => $st->name])->save();
                    $updated++;
                } else {
                    User::create(['name' => $st->name, 'username' => $st->roll, 'role' => 'student', 'roll' => $st->roll, 'password' => $hash]);
                    $created++;
                }
            }
        });
        $first = $students->first()->roll;
        $this->info("{$batch->id}: {$updated} logins updated, {$created} created.");
        $this->line("Students sign in with their roll and student + last three digits, e.g. {$first} / " . self::passwordOf($first) . '.');
        return self::SUCCESS;
    }
}
