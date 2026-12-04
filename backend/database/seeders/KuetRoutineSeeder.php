<?php

namespace Database\Seeders;

use App\Models\Offering;
use App\Models\Setting;
use App\Models\Teacher;
use App\Models\User;
use App\Support\Roster;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * The real CSE KUET routine for 3rd Year 2nd Term (2K22), session 2024-2025:
 * its 15 teachers and 10 courses with both sections' classes
 * (routine_2K22_3y2t.json, typed from the signed routine sheet).
 *
 *   php artisan db:seed --class=KuetRoutineSeeder
 *
 * Safe to run again. Teachers are added or updated by their initials
 * (login = initials in lower case, the demo teacher password until they
 * change it). Designation, e-mail, phone and office come from the
 * department's contact list (teachers_cse_kuet.json) where it has them and
 * otherwise stay empty; values already entered are never overwritten. 2K22's current offering
 * of each course is updated in place, so marks already entered stay with
 * the course; missing ones are created. Kazi Saeed Alam (the course
 * coordinator on the sheet) becomes the coordinator and Prof. Dr.
 * Al-Mahmud (the head who signed it) the head of the department.
 */
class KuetRoutineSeeder extends Seeder
{
    public function run(): void
    {
        $d = json_decode(file_get_contents(__DIR__ . '/routine_2K22_3y2t.json'), true);
        $days = ['Sun' => 0, 'Mon' => 1, 'Tue' => 2, 'Wed' => 3, 'Thu' => 4, 'Fri' => 5, 'Sat' => 6];
        $password = Hash::make(config('obe.demo.teacher_password'));

        DB::transaction(function () use ($d, $days, $password) {
            $people = $d['teachers'];
            if (! empty($d['head'])) $people[] = $d['head'] + ['isHead' => true];
            foreach ($people as $t) {
                $existing = Teacher::find($t['id']);
                // made-up values an earlier version of this seeder wrote
                $designation = $existing->designation ?? null;
                $email = $existing->email ?? null;
                if ($designation === 'Faculty member') $designation = null;
                if ($email === $t['id'] . '@cse.kuet.ac.bd') $email = null;
                Teacher::updateOrCreate(['id' => $t['id']], [
                    'name' => $t['name'],
                    'designation' => $designation,
                    'email' => $email,
                    'phone' => $existing->phone ?? null,
                    'username' => $t['id'],
                    'status' => $existing->status ?? 'active',
                ]);
                $u = User::where('username', $t['id'])->first();
                if ($u) $u->update(['name' => $t['name'], 'role' => 'teacher', 'teacher_id' => $t['id']] + ($u->email === $t['id'] . '@cse.kuet.ac.bd' ? ['email' => null] : []));
                else User::create(['name' => $t['name'], 'username' => $t['id'], 'role' => 'teacher', 'teacher_id' => $t['id'], 'email' => null, 'password' => $password]);
            }
            // contact details from the department's list, only where still empty
            // (what the head has entered since is never overwritten)
            $contacts = json_decode(file_get_contents(__DIR__ . '/teachers_cse_kuet.json'), true);
            foreach ($contacts['teachers'] as $c) {
                $t = Teacher::find($c['id']);
                if (! $t && ! empty($c['name'])) {
                    // a faculty member who is not on this routine: add them too
                    $t = Teacher::create(['id' => $c['id'], 'name' => $c['name'], 'username' => $c['id'], 'status' => 'active']);
                    if (! User::where('username', $c['id'])->exists()) {
                        User::create(['name' => $c['name'], 'username' => $c['id'], 'role' => 'teacher', 'teacher_id' => $c['id'], 'email' => null, 'password' => $password]);
                    }
                }
                if (! $t) continue;
                foreach (['designation', 'email', 'phone', 'office'] as $f) {
                    if (! empty($c[$f]) && empty($t->{$f})) $t->{$f} = $c[$f];
                }
                $t->save();
            }

            // people the department says are not to be listed as teachers: take
            // them out again if an earlier run added them and they teach nothing
            foreach ($contacts['notTeachers'] ?? [] as $id) {
                $t = Teacher::find($id);
                if (! $t) continue;
                $teaches = Offering::all()->contains(fn ($o) => in_array($id, $o->teacher_ids ?? [], true));
                if ($teaches) continue;
                User::where('teacher_id', $id)->where('role', 'teacher')->delete();
                $t->delete();
            }

            // one head of the department: the one who signed the routine
            if (! empty($d['head'])) {
                Teacher::where('id', '!=', $d['head']['id'])->where('is_head', true)->update(['is_head' => false]);
                Teacher::whereKey($d['head']['id'])->update(['is_head' => true]);
                // the head's login acts as this teacher (their own courses, if any)
                User::where('username', 'admin')->update(['teacher_id' => $d['head']['id'], 'name' => $d['head']['name']]);
            }

            foreach ($d['courses'] as $c) {
                $routine = [];
                foreach (['A', 'B'] as $sec) {
                    foreach ($d['routine'][$sec] as [$day, $period, $length, $code, $x]) {
                        if ($code !== $c['code']) continue;
                        $slot = ['group' => $x['group'] ?? $sec, 'day' => $days[$day], 'period' => $period, 'length' => $length];
                        if ($c['type'] === 'theory') {
                            $slot['by'] = $x['by'];
                            $slot['room'] = $d['rooms']['theory'][$sec][! empty($x['star']) ? 'star' : 'main'];
                        } else {
                            $slot['room'] = $d['rooms']['lab'][$c['code']] ?? null;
                        }
                        if (! empty($x['alt'])) $slot['alt'] = $x['alt'];
                        $routine[] = array_filter($slot, fn ($v) => $v !== null);
                    }
                }
                $o = Offering::where('code', $c['code'])->where('batch_id', $d['batchId'])->where('archived', false)->first()
                    ?? new Offering(['id' => 'o' . strtolower(str_replace(' ', '', $c['code'])) . strtolower($d['batchId']), 'extra_rolls' => [], 'proposed_at' => now()]);
                $o->fill([
                    'code' => $c['code'], 'title' => $c['title'], 'type' => $c['type'], 'course_id' => $c['courseId'],
                    'batch_id' => $d['batchId'], 'session' => $d['session'], 'year' => $d['year'], 'term' => $d['term'],
                    'teacher_ids' => $c['teachers'], 'routine' => $routine,
                    'parts' => $c['type'] === 'theory' ? ['p1' => $c['teachers'][0], 'p2' => $c['teachers'][1]] : null,
                    'status' => 'approved', 'head_note' => '', 'reviewed_at' => now(),
                ]);
                $o->archived = false;
                $o->save();
            }
            Setting::put('coordinator_id', $d['coordinator']);
        });
        Roster::flush();
        $this->command?->info('Entered ' . count($d['teachers']) . ' teachers and ' . count($d['courses']) . ' courses for ' . $d['batchId'] . ' (' . $d['session'] . ').');
    }
}
