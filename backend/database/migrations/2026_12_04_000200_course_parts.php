<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * KUET: a theory course has two teachers for BOTH sections. The two decide
 * between themselves who takes Part 1 and Part 2; Part 1 marks term-final
 * Section A and Part 2 Section B.
 *   offerings.parts   { "p1": teacher id, "p2": teacher id } (theory only)
 * Each class of the routine says who takes it (routine[].by = p1 | p2 |
 * both, "both" = a combined class the two take in turns) and its room.
 * Replaces offerings.section_teachers from the previous migration (it was
 * never used with real data).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('offerings', function (Blueprint $table) {
            $table->json('parts')->nullable()->after('teacher_ids');
        });
        if (Schema::hasColumn('offerings', 'section_teachers')) {
            Schema::table('offerings', fn (Blueprint $table) => $table->dropColumn('section_teachers'));
        }
    }

    public function down(): void
    {
        Schema::table('offerings', function (Blueprint $table) {
            $table->json('section_teachers')->nullable()->after('teacher_ids');
            $table->dropColumn('parts');
        });
    }
};
