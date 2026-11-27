<?php

namespace App\Support;

/**
 * Attendance % per student, merged across sections — a port of the app's
 * computeStudentStats(): a student's total is the submitted classes of
 * THEIR section / lab group; a double period counts twice.
 */
class AttendanceStats
{
    public static function isPresent(?string $v): bool
    {
        return $v === 'P' || ($v === 'L' && config('obe.late_counts_as_present'));
    }

    /**
     * @param array $roster  Roster::of()
     * @param iterable $sessions ClassSession models (any order)
     * @return array<string, array{attended:int,total:int,pct:float,status:string}>
     */
    public static function compute(array $roster, iterable $sessions): array
    {
        $taken = [];
        foreach ($sessions as $s) if (is_array($s->records)) $taken[] = $s;
        $out = [];
        foreach ($roster as $st) {
            $attended = 0;
            $total = 0;
            foreach ($taken as $s) {
                if (! Roster::inGroup($st, $s->group)) continue;
                $w = $s->weight ?: 1;
                $total += $w;
                if (self::isPresent($s->records[$st['roll']] ?? null)) $attended += $w;
            }
            $pct = $total ? round($attended / $total * 100, 1) : 0.0;
            $out[$st['roll']] = ['attended' => $attended, 'total' => $total, 'pct' => $pct, 'status' => self::status($pct, $total)];
        }
        return $out;
    }

    public static function status(float $pct, int $total): string
    {
        if (! $total) return 'none';
        if ($pct < config('obe.eligible_pct')) return 'risk';
        if ($pct < config('obe.warn_pct')) return 'warn';
        return 'ok';
    }

    /** Classes in a row needed to get back to $target %. */
    public static function classesNeeded(int $attended, int $total, float $target): int
    {
        $t = $target / 100;
        if (! $total || $attended / $total >= $t) return 0;
        return (int) ceil(($t * $total - $attended) / (1 - $t));
    }
}
