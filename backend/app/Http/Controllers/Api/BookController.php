<?php

namespace App\Http\Controllers\Api;

use App\Models\CourseBook;
use App\Models\Offering;
use App\Models\User;
use App\Support\BookPatch;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Course books (the CO-PO workbook of a course for a batch).
 *   GET   /api/books/{id}           teachers of the course, head, coordinator
 *   PUT   /api/books/{id}           first save of a book the app created
 *   PATCH /api/books/{id} { sets }  changes by path (see BookPatch)
 * A theory teacher may change the theory sheets, a lab teacher the lab
 * sheet; either may change the CO profile and CO–PO map.
 */
class BookController extends ApiController
{
    /** @return array{theory: bool, lab: bool} */
    private function parts(User $u, string $bookId): array
    {
        $parts = ['theory' => false, 'lab' => false];
        foreach (Offering::where('status', 'approved')->get() as $o) {
            if ($o->bookId() !== $bookId || ! $o->taughtBy($u->actingTeacherId())) continue;
            $parts[$o->type === 'theory' ? 'theory' : 'lab'] = true;
        }
        return $parts;
    }

    /** secA / secB → the teacher who enters it, when the course has two teachers. */
    private function examParts(User $u, string $bookId): array
    {
        foreach (Offering::where('status', 'approved')->where('type', 'theory')->get() as $o) {
            if ($o->bookId() !== $bookId || ! $o->taughtBy($u->actingTeacherId())) continue;
            if (count($o->teacher_ids ?? []) < 2) return [];
            $p = $o->partsOrDefault();
            return ['secA' => $p['p1'], 'secB' => $p['p2']];
        }
        return [];
    }

    private function canRead(User $u, string $id): bool
    {
        if ($u->isAdmin() || $u->isCoordinator()) return true;
        $p = $this->parts($u, $id);
        return $p['theory'] || $p['lab'];
    }

    public function show(Request $r, string $id)
    {
        if (! $this->canRead($r->user(), $id)) $this->deny();
        $b = CourseBook::findOrFail($id);
        return response()->json(['book' => $b->book() + ['version' => $b->version]]);
    }

    public function create(Request $r, string $id)
    {
        $u = $r->user();
        $p = $this->parts($u, $id);
        if (! $p['theory'] && ! $p['lab']) $this->deny();
        $data = $r->validate(['book' => 'required|array', 'book.courseId' => 'required|string', 'book.batchId' => 'required|string']);
        $book = $data['book'];
        if ("{$book['courseId']}|{$book['batchId']}" !== $id) return response()->json(['message' => 'Book id does not match.'], 422);
        unset($book['version'], $book['updatedAt'], $book['updatedBy'], $book['stats'], $book['studentView']);
        $existing = CourseBook::find($id);
        if ($existing) return response()->json(['book' => $existing->book() + ['version' => $existing->version], 'existed' => true]);
        $b = new CourseBook(['id' => $id, 'course_id' => $book['courseId'], 'batch_id' => $book['batchId'], 'updated_by' => $u->actingTeacherId()]);
        $b->setBook($book);
        $b->version = 1;
        $b->save();
        return response()->json(['version' => 1], 201);
    }

    public function patch(Request $r, string $id)
    {
        $u = $r->user();
        $p = $this->parts($u, $id);
        if (! $p['theory'] && ! $p['lab']) $this->deny();
        $sets = $r->input('sets');
        if (! is_array($sets)) return response()->json(['message' => 'sets must be a list of [path, value].'], 422);
        BookPatch::validate($sets);
        $examParts = $this->examParts($u, $id);
        foreach ($sets as $set) {
            $part = BookPatch::partOf($set[0]);
            if ($part !== 'any' && ! $p[$part]) {
                $this->deny($part === 'lab' ? 'Only the sessional (lab) teacher can change the lab sheet.' : 'Only the theory teacher can change the theory sheets.');
            }
            // term-final Section A = Part 1 teacher, Section B = Part 2 teacher
            $sheet = $set[0][1] ?? null;
            if (($set[0][0] ?? null) === 'theory' && isset($examParts[$sheet]) && $examParts[$sheet] !== $u->actingTeacherId()) {
                $this->deny($sheet === 'secA'
                    ? 'Term-final Section A is entered by the Part 1 teacher of this course.'
                    : 'Term-final Section B is entered by the Part 2 teacher of this course.');
            }
        }
        $version = DB::transaction(function () use ($id, $sets, $u) {
            $b = CourseBook::lockForUpdate()->findOrFail($id);
            $b->setBook(BookPatch::apply($b->book(), $sets));
            $b->version += 1;
            $b->updated_by = $u->actingTeacherId();
            $b->save();
            return $b->version;
        });
        return response()->json(['version' => $version]);
    }
}
