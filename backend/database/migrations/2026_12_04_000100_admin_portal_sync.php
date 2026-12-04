<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Head and coordinator portals on the shared database.
 *   teachers.status            active | leave (the head marks it)
 *   offerings.section_teachers { "A": [teacher ids], "B": [...] } — who
 *                              teaches each section; teacher_ids stays the
 *                              union of both, so permissions are unchanged
 *   admin_workspaces           one row: the coordinator's working copy
 *                              (draft), which changes are sent to the head,
 *                              the head's notes, and the approved duties.
 *                              The approved course teachers and routine
 *                              live in offerings, which every portal reads.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('teachers', function (Blueprint $table) {
            $table->string('status', 16)->default('active')->after('is_head');
        });
        Schema::table('offerings', function (Blueprint $table) {
            $table->json('section_teachers')->nullable()->after('teacher_ids');
        });
        Schema::create('admin_workspaces', function (Blueprint $table) {
            $table->unsignedTinyInteger('id')->primary();
            $table->unsignedInteger('version')->default(0);
            $table->json('draft')->nullable();
            $table->json('submitted')->nullable();
            $table->json('suggestions')->nullable();
            $table->json('live_duties')->nullable();
            $table->string('updated_by', 16)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_workspaces');
        Schema::table('offerings', fn (Blueprint $table) => $table->dropColumn('section_teachers'));
        Schema::table('teachers', fn (Blueprint $table) => $table->dropColumn('status'));
    }
};
