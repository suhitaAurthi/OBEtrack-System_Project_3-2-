<?php

namespace App\Support;

/**
 * What a student may see of a course book — a port of the app's
 * publishedBook() (utils/obeBook.js) plus two rules of the student API:
 *   - only published tests (unpublished ones are removed, CO mapping too)
 *   - only the student's OWN marks; class average / highest come as
 *     aggregates in `stats`, never as other students' rows.
 */
class BookView
{
    public const SHEETS = [
        'ct' => ['groups' => 3, 'per' => 3],
        'assign' => ['groups' => 3, 'per' => 3],
        'secA' => ['groups' => 4, 'per' => 4],
        'secB' => ['groups' => 4, 'per' => 4],
        'lab' => ['groups' => 5, 'per' => 3],
    ];

    public static function groupCols(string $sheet, int $g): array
    {
        $per = self::SHEETS[$sheet]['per'];
        return range($g * $per, $g * $per + $per - 1);
    }

    public static function pubKey(string $sheet, int $g): string
    {
        return in_array($sheet, ['secA', 'secB'], true) ? 'final' : "$sheet:$g";
    }

    public static function colMax(array $alloc, int $c): float
    {
        $m = 0;
        foreach ($alloc as $row) {
            $v = (float) ($row[$c] ?? 0);
            if ($v > 0) $m += $v;
        }
        return $m;
    }

    public static function groupTotal(array $alloc, string $sheet, int $g): float
    {
        return array_sum(array_map(fn ($c) => self::colMax($alloc, $c), self::groupCols($sheet, $g)));
    }

    private static function hasAny(?array $row, array $cols): bool
    {
        foreach ($cols as $c) if (($row[$c] ?? null) !== null) return true;
        return false;
    }

    private static function sumCols(?array $row, array $cols): float
    {
        $s = 0;
        foreach ($cols as $c) $s += (float) ($row[$c] ?? 0);
        return $s;
    }

    private static function stats(array $values): array
    {
        if (! $values) return ['avg' => null, 'highest' => null];
        $avg = array_sum($values) / count($values);
        return ['avg' => round($avg, 1), 'highest' => max($values)];
    }

    private static function hide(array $cfg, string $sheet, array $pub, ?callable $pick = null, ?callable $put = null): array
    {
        $hide = [];
        for ($g = 0; $g < self::SHEETS[$sheet]['groups']; $g++) {
            $key = $sheet === 'lab' ? "lab:$g" : self::pubKey($sheet, $g);
            if (empty($pub[$key])) $hide = array_merge($hide, self::groupCols($sheet, $g));
        }
        if (! $hide) return $cfg;
        $cfg['alloc'] = array_map(fn ($row) => array_map(fn ($v, $c) => in_array($c, $hide, true) ? 0 : $v, $row, array_keys($row)), $cfg['alloc'] ?? []);
        $marks = [];
        foreach ($cfg['marks'] ?? [] as $roll => $m) {
            $row = $pick ? $pick($m) : $m;
            $row = array_map(fn ($v, $c) => in_array($c, $hide, true) ? null : $v, $row ?? [], array_keys($row ?? []));
            $marks[$roll] = $put ? $put($m, $row) : $row;
        }
        $cfg['marks'] = $marks;
        return $cfg;
    }

    public static function published(array $book): array
    {
        $pub = $book['published'] ?? [];
        if (! empty($book['theory'])) {
            $t = $book['theory'];
            $book['theory'] = [
                'ct' => self::hide($t['ct'], 'ct', $pub),
                'assign' => array_merge(self::hide($t['assign'], 'assign', $pub), ['attn' => ! empty($pub['attn']) ? ($t['assign']['attn'] ?? []) : []]),
                'secA' => self::hide($t['secA'], 'secA', $pub),
                'secB' => self::hide($t['secB'], 'secB', $pub),
            ];
        }
        if (! empty($book['lab'])) {
            $lab = self::hide($book['lab'], 'lab', $pub, fn ($m) => $m['act'] ?? [], fn ($m, $row) => array_merge($m, ['act' => $row]));
            foreach ($lab['marks'] ?? [] as $roll => $m) {
                foreach (['attn', 'quiz', 'viva', 'other'] as $k) {
                    if (empty($pub["lab:$k"])) $m[$k] = null;
                }
                $lab['marks'][$roll] = $m;
            }
            $book['lab'] = $lab;
        }
        return $book;
    }

    /** Class average / highest of every published item (no rolls). */
    public static function itemStats(array $book): array
    {
        $out = [];
        $t = $book['theory'] ?? null;
        if ($t) {
            foreach (['ct', 'assign'] as $sheet) {
                for ($g = 0; $g < 3; $g++) {
                    if (self::groupTotal($t[$sheet]['alloc'] ?? [], $sheet, $g) <= 0) continue;
                    $cols = self::groupCols($sheet, $g);
                    $vals = [];
                    foreach ($t[$sheet]['marks'] ?? [] as $row) if (self::hasAny($row, $cols)) $vals[] = self::sumCols($row, $cols);
                    $out["$sheet:$g"] = self::stats($vals);
                }
            }
            $cols = range(0, 15);
            $rolls = array_unique(array_merge(array_keys($t['secA']['marks'] ?? []), array_keys($t['secB']['marks'] ?? [])));
            $vals = [];
            foreach ($rolls as $r) {
                $a = $t['secA']['marks'][$r] ?? null;
                $b = $t['secB']['marks'][$r] ?? null;
                if (self::hasAny($a, $cols) || self::hasAny($b, $cols)) $vals[] = self::sumCols($a, $cols) + self::sumCols($b, $cols);
            }
            $out['final'] = self::stats($vals);
        }
        $l = $book['lab'] ?? null;
        if ($l) {
            for ($g = 0; $g < 5; $g++) {
                if (self::groupTotal($l['alloc'] ?? [], 'lab', $g) <= 0) continue;
                $cols = self::groupCols('lab', $g);
                $vals = [];
                foreach ($l['marks'] ?? [] as $m) if (self::hasAny($m['act'] ?? [], $cols)) $vals[] = self::sumCols($m['act'] ?? [], $cols);
                $out["lab:$g"] = self::stats($vals);
            }
            foreach (['quiz', 'viva'] as $k) {
                $vals = [];
                foreach ($l['marks'] ?? [] as $m) if (($m[$k] ?? null) !== null) $vals[] = (float) $m[$k];
                $out["lab:$k"] = self::stats($vals);
            }
        }
        return $out;
    }

    /** The book as `$roll` may see it. */
    public static function forStudent(array $book, string $roll): array
    {
        $view = self::published($book);
        $stats = self::itemStats($view);
        $own = fn (array $map) => (object) (array_key_exists($roll, $map) ? [$roll => $map[$roll]] : []);
        if (! empty($view['theory'])) {
            foreach (['ct', 'assign', 'secA', 'secB'] as $s) $view['theory'][$s]['marks'] = $own($view['theory'][$s]['marks'] ?? []);
            $view['theory']['assign']['attn'] = $own($view['theory']['assign']['attn'] ?? []);
        }
        if (! empty($view['lab'])) $view['lab']['marks'] = $own($view['lab']['marks'] ?? []);
        $view['stats'] = (object) $stats;
        $view['studentView'] = true;
        unset($view['updatedBy']);
        return $view;
    }
}
