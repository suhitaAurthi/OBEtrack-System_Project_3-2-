<?php

namespace App\Support;

use App\Models\Batch;
use App\Models\Offering;
use App\Models\Student;

/**
 * Who is on a course and in which section / lab group. A port of the app's
 * utils/attendance.js getRoster(): the whole batch plus retake students.
 */
class Roster
{
    private static array $cache = [];

    public static function sectionOfSerial(int $serial): string
    {
        return $serial <= config('obe.section_split') ? 'A' : 'B';
    }

    public static function labGroupOfSerial(int $serial): string
    {
        $sec = self::sectionOfSerial($serial);
        $within = $sec === 'A' ? $serial : $serial - config('obe.section_split');
        return $sec . ($within <= config('obe.lab_group_size') ? '1' : '2');
    }

    /** @return array<int, array{roll:string, serial:int, section:string, labGroup:string, retake:bool}> */
    public static function of(Offering $o): array
    {
        $key = $o->id . '|' . json_encode($o->extra_rolls);
        if (isset(self::$cache[$key])) return self::$cache[$key];
        $batch = Batch::find($o->batch_id);
        $list = [];
        if ($batch) {
            $rolls = Student::where('batch_id', $o->batch_id)->where('roll', 'like', $batch->roll_prefix . '%')->orderBy('roll')->pluck('roll');
            foreach ($rolls as $roll) $list[] = self::entry($roll, false);
        }
        foreach ($o->extra_rolls ?? [] as $roll) {
            if (! collect($list)->contains('roll', $roll)) $list[] = self::entry((string) $roll, true);
        }
        return self::$cache[$key] = $list;
    }

    public static function rolls(Offering $o): array
    {
        return array_column(self::of($o), 'roll');
    }

    public static function entry(string $roll, bool $retake): array
    {
        $serial = (int) substr($roll, -3);
        return ['roll' => $roll, 'serial' => $serial, 'section' => self::sectionOfSerial($serial), 'labGroup' => self::labGroupOfSerial($serial), 'retake' => $retake];
    }

    public static function inGroup(array $st, ?string $group): bool
    {
        return ! $group || $group === 'ALL' || $st['section'] === $group || $st['labGroup'] === $group;
    }

    /** Is this student on this offering's list? */
    public static function enrolled(Offering $o, string $roll): bool
    {
        return in_array($roll, self::rolls($o), true);
    }

    public static function flush(): void
    {
        self::$cache = [];
    }
}
