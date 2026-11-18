<?php

namespace App\Services;

use App\Models\AlertState;
use App\Models\AttendanceWarning;
use App\Models\ClassSession;
use App\Models\Offering;
use App\Models\StudentNotice;
use App\Support\AttendanceStats;
use App\Support\Roster;

/**
 * Automatic attendance alerts. After every submitted sheet each student's
 * percentage in the course is recomputed; a student whose level gets worse
 *   ok → warn  (below 65%)   or   → risk  (below 60%, not eligible)
 * gets one notice in the app and a push notification. Nothing is sent again
 * until the level changes, and nothing before OBE_ALERT_MIN_CLASSES classes.
 * Getting back above a limit resets the level silently.
 */
class AttendanceAlerts
{
    private const RANK = ['ok' => 0, 'warn' => 1, 'risk' => 2];

    /** @return array{warn: string[], risk: string[]} rolls newly alerted */
    public static function run(Offering $o): array
    {
        $roster = Roster::of($o);
        $stats = AttendanceStats::compute($roster, ClassSession::where('offering_id', $o->id)->get());
        $states = AlertState::where('offering_id', $o->id)->pluck('level', 'roll')->all();
        $newly = ['warn' => [], 'risk' => []];

        foreach ($stats as $roll => $st) {
            $roll = (string) $roll; // PHP turns "2207011" keys into integers
            if ($st['total'] < config('obe.alert_min_classes')) continue;
            $level = $st['status'] === 'none' ? 'ok' : $st['status'];
            $prev = $states[$roll] ?? 'ok';
            if ($level === $prev) continue;
            if (self::RANK[$level] > self::RANK[$prev]) {
                $newly[$level][] = $roll;
                self::notice($o, $roll, $level, $st);
            }
            AlertState::query()->updateOrInsert(['offering_id' => $o->id, 'roll' => (string) $roll], ['level' => $level, 'updated_at' => now(), 'created_at' => now()]);
        }

        foreach ($newly as $level => $rolls) {
            if (! $rolls) continue;
            AttendanceWarning::create(['offering_id' => $o->id, 'rolls' => $rolls, 'sent_by' => null, 'auto' => true, 'level' => $level, 'sent_at' => now()->format('Y-m-d\TH:i:s')]);
        }
        return $newly;
    }

    private static function notice(Offering $o, string $roll, string $level, array $st): void
    {
        $eligible = config('obe.eligible_pct');
        $warn = config('obe.warn_pct');
        if ($level === 'risk') {
            $need = AttendanceStats::classesNeeded($st['attended'], $st['total'], $eligible);
            $title = "{$o->code}: attendance {$st['pct']}%";
            $body = "Below {$eligible}% — you are not eligible for the term final right now. Attend the next {$need} class" . ($need === 1 ? '' : 'es') . " in a row to get back to {$eligible}%.";
        } else {
            $need = AttendanceStats::classesNeeded($st['attended'], $st['total'], $warn);
            $title = "{$o->code}: attendance {$st['pct']}%";
            $body = "Below {$warn}%. Attend the next {$need} class" . ($need === 1 ? '' : 'es') . " in a row to get back above {$warn}%; below {$eligible}% you can't sit the term final.";
        }
        StudentNotice::create(['roll' => $roll, 'kind' => $level === 'risk' ? 'attendance_risk' : 'attendance_warn', 'offering_id' => $o->id, 'pct' => $st['pct'], 'title' => $title, 'body' => $body]);
        ExpoPush::toRolls([$roll], $title, $body, ['type' => 'attendance', 'offeringId' => $o->id]);
    }
}
