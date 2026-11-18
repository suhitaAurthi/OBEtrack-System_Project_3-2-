<?php

namespace App\Support;

use Illuminate\Validation\ValidationException;

/**
 * Applies the app's book edits: a list of [path, value] where path is a list
 * of keys ('theory', 'ct', 'marks', '2207001'). A null value removes the key.
 * The app sends only what changed (utils/bookSync.js), so two teachers of the
 * same course (theory + lab) never overwrite each other's work.
 */
class BookPatch
{
    // Who may change what: 'theory' / 'lab' parts, or 'any' teacher of the book.
    public static function partOf(array $path): ?string
    {
        $top = $path[0] ?? null;
        $key = (string) ($path[1] ?? '');
        return match ($top) {
            'theory' => 'theory',
            'lab' => 'lab',
            'published', 'info' => $key === '' ? 'any' : (str_starts_with($key, 'lab') ? 'lab' : 'theory'),
            'labels' => $key === 'lab' ? 'lab' : 'theory',
            'threshold', 'copo', 'cos' => 'any',
            default => null, // id, courseId, batchId … are fixed
        };
    }

    public static function validate(array $sets): void
    {
        if (count($sets) > 5000) throw ValidationException::withMessages(['sets' => 'Too many changes in one request.']);
        foreach ($sets as $i => $set) {
            if (! is_array($set) || count($set) !== 2 || ! is_array($set[0]) || count($set[0]) < 1 || count($set[0]) > 6) {
                throw ValidationException::withMessages(["sets.$i" => 'Each change is [path, value].']);
            }
            foreach ($set[0] as $seg) {
                if (! is_string($seg) && ! is_int($seg)) throw ValidationException::withMessages(["sets.$i" => 'Bad path.']);
                if (! preg_match('/^[A-Za-z0-9:_\-]{1,40}$/', (string) $seg)) throw ValidationException::withMessages(["sets.$i" => 'Bad path.']);
            }
            if (self::partOf($set[0]) === null) throw ValidationException::withMessages(["sets.$i" => "'{$set[0][0]}' can't be changed."]);
        }
    }

    public static function apply(array $book, array $sets): array
    {
        foreach ($sets as [$path, $value]) {
            $ref = &$book;
            $last = array_pop($path);
            foreach ($path as $seg) {
                if (! isset($ref[$seg]) || ! is_array($ref[$seg])) $ref[$seg] = [];
                $ref = &$ref[$seg];
            }
            if ($value === null && self::isMapChild($path)) unset($ref[$last]);
            else $ref[$last] = $value;
            unset($ref);
        }
        return $book;
    }

    // Under these maps a null means "remove this entry" (a roll's marks,
    // a published flag); elsewhere null is a real value (e.g. theory = null).
    private static function isMapChild(array $parent): bool
    {
        $last = end($parent);
        return in_array($last, ['marks', 'attn', 'published', 'info', 'labels'], true);
    }
}
