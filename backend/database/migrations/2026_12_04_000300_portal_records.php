<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The rest of the head / coordinator portal on the shared database:
 *   dept_notices          notices the head or coordinator post; `to` says who
 *                         reads them ({ kind: everyone | teachers | students |
 *                         batch | teachers_list, batch?, teacherIds? })
 *   activity_log          who changed what in the portals (newest first)
 *   offerings.checklist   OBE checklist of a course: { key: { done, by, at } }
 * OBE and workload targets are one row of `settings` (key obe_targets).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('dept_notices', function (Blueprint $table) {
            $table->id();
            $table->string('title', 160);
            $table->text('body');
            $table->string('audience', 255);
            $table->json('to')->nullable();
            $table->boolean('pinned')->default(false);
            $table->string('posted_by', 120)->nullable();
            $table->timestamps();
        });

        Schema::create('activity_log', function (Blueprint $table) {
            $table->id();
            $table->string('actor', 120);
            $table->unsignedBigInteger('user_id')->nullable();
            $table->string('text', 500);
            $table->timestamp('created_at')->useCurrent()->index();
        });

        Schema::table('offerings', function (Blueprint $table) {
            $table->json('checklist')->nullable()->after('routine');
        });
    }

    public function down(): void
    {
        Schema::table('offerings', fn (Blueprint $table) => $table->dropColumn('checklist'));
        Schema::dropIfExists('activity_log');
        Schema::dropIfExists('dept_notices');
    }
};
