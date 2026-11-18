<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// OBEtrack's tables. Ids of teachers, offerings and class sessions are short
// strings ('t1', 'o1', 'cs-…') because the app creates them and refers to them.
// Larger structures (a course book, an attendance sheet, a routine) are JSON:
// the app reads and writes them whole or by path, and MySQL keeps them as is.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('teachers', function (Blueprint $table) {
            $table->string('id', 32)->primary();
            $table->string('name');
            $table->string('designation')->default('Lecturer');
            $table->string('email')->unique();
            $table->string('phone')->nullable();
            $table->string('username')->unique();
            $table->boolean('is_head')->default(false);
            $table->timestamps();
        });

        Schema::create('settings', function (Blueprint $table) {
            $table->string('key')->primary();
            $table->json('value')->nullable();
            $table->timestamps();
        });

        Schema::create('batches', function (Blueprint $table) {
            $table->string('id', 8)->primary();       // 2K22
            $table->string('year_label');
            $table->string('roll_prefix', 8);          // 2207
            $table->unsignedSmallInteger('size');
            $table->unsignedTinyInteger('year');
            $table->unsignedTinyInteger('term');
        });

        Schema::create('students', function (Blueprint $table) {
            $table->string('roll', 16)->primary();
            $table->string('name');
            $table->string('batch_id', 8)->index();
        });

        Schema::create('offerings', function (Blueprint $table) {
            $table->string('id', 40)->primary();
            $table->string('code', 16);
            $table->string('title');
            $table->enum('type', ['theory', 'lab']);
            $table->string('course_id', 16)->index();  // curriculum entry, e.g. CSE3209
            $table->string('batch_id', 8)->index();
            $table->string('session', 16);
            $table->unsignedTinyInteger('year');
            $table->unsignedTinyInteger('term');
            $table->enum('status', ['proposed', 'approved', 'changes'])->default('proposed');
            $table->text('head_note')->nullable();
            $table->boolean('archived')->default(false);
            $table->json('teacher_ids');
            $table->json('extra_rolls');
            $table->json('routine');
            $table->timestamp('proposed_at')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();
            $table->index(['batch_id', 'session', 'code']);
        });

        // One CO-PO attainment workbook per curriculum course per batch.
        Schema::create('course_books', function (Blueprint $table) {
            $table->string('id', 40)->primary();       // "CSE3209|2K22"
            $table->string('course_id', 16);
            $table->string('batch_id', 8);
            $table->longText('data');                   // the book (JSON), see the app's utils/obeBook.js
            $table->unsignedInteger('version')->default(1);
            $table->string('updated_by', 32)->nullable();
            $table->timestamps();
        });

        Schema::create('class_sessions', function (Blueprint $table) {
            $table->string('id', 80)->primary();
            $table->string('offering_id', 40)->index();
            $table->string('group', 4);                 // A, B, A1, A2, B1, B2
            $table->date('date');
            $table->unsignedTinyInteger('period');
            $table->unsignedTinyInteger('length')->default(1);
            $table->unsignedTinyInteger('weight')->default(1);
            $table->string('topic')->default('');
            $table->json('records')->nullable();        // { roll: "P" | "A" | "L" }
            $table->string('created_by', 32)->nullable();
            $table->string('taken_by', 32)->nullable();
            $table->string('taken_at', 32)->nullable(); // local date-time from the phone
            $table->string('edited_by', 32)->nullable();
            $table->string('edited_at', 32)->nullable();
            $table->timestamps();
            $table->unique(['offering_id', 'group', 'date', 'period']);
        });

        Schema::create('attendance_warnings', function (Blueprint $table) {
            $table->id();
            $table->string('offering_id', 40)->index();
            $table->json('rolls');
            $table->string('sent_by', 32)->nullable(); // null = sent automatically
            $table->boolean('auto')->default(false);
            $table->string('level', 8)->nullable();    // warn (< 65%) | risk (< 60%)
            $table->string('sent_at', 32);
            $table->timestamps();
        });

        // Last attendance level a student was told about, per course, so an
        // automatic alert goes out once when the level gets worse.
        Schema::create('attendance_alert_states', function (Blueprint $table) {
            $table->string('offering_id', 40);
            $table->string('roll', 16);
            $table->string('level', 8);                 // ok | warn | risk
            $table->timestamps();
            $table->primary(['offering_id', 'roll']);
        });

        Schema::create('student_notices', function (Blueprint $table) {
            $table->id();
            $table->string('roll', 16)->index();
            $table->string('kind', 24);                 // attendance_warn | attendance_risk | teacher_warning
            $table->string('offering_id', 40)->nullable();
            $table->decimal('pct', 5, 1)->nullable();
            $table->string('title');
            $table->text('body');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
        });

        Schema::create('push_tokens', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('token')->unique();
            $table->timestamps();
        });

        // Anonymous: no roll on the answer. feedback_given only stops a
        // student from answering twice for the same teacher of a course.
        Schema::create('feedback', function (Blueprint $table) {
            $table->id();
            $table->string('offering_id', 40)->index();
            $table->string('teacher_id', 32)->index();
            $table->json('ratings');
            $table->text('comment')->nullable();
            $table->timestamps();
        });

        Schema::create('feedback_given', function (Blueprint $table) {
            $table->string('roll', 16);
            $table->string('offering_id', 40);
            $table->string('teacher_id', 32);
            $table->timestamps();
            $table->primary(['roll', 'offering_id', 'teacher_id']);
        });

        Schema::create('project_courses', function (Blueprint $table) {
            $table->string('id', 16)->primary();        // p1
            $table->string('code', 16);
            $table->string('title');
            $table->string('batch_id', 8);
            $table->unsignedTinyInteger('team_size');
            $table->json('rubric');                     // [{ key, label, max, co, optional }]
        });

        Schema::create('project_teams', function (Blueprint $table) {
            $table->id();
            $table->string('project_course_id', 16)->index();
            $table->unsignedSmallInteger('team_no');
            $table->string('label', 16);
            $table->json('members');                    // [roll, ...]
            $table->string('supervisor_id', 32)->nullable()->index();
            $table->string('topic_title');
            $table->text('problem')->nullable();
            $table->string('github_url')->nullable();
            $table->timestamps();
            $table->unique(['project_course_id', 'team_no']);
        });

        Schema::create('project_marks', function (Blueprint $table) {
            $table->string('project_course_id', 16);
            $table->string('roll', 16);
            $table->json('marks');                      // { criterion: marks }
            $table->timestamps();
            $table->primary(['project_course_id', 'roll']);
        });

        Schema::create('project_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_team_id')->constrained()->cascadeOnDelete();
            $table->enum('kind', ['proposal', 'report']);
            $table->string('original_name');
            $table->string('path');
            $table->string('mime', 120);
            $table->unsignedInteger('size');
            $table->string('sha256', 64);
            $table->string('uploaded_by', 16);          // roll
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['project_documents', 'project_marks', 'project_teams', 'project_courses', 'feedback_given', 'feedback', 'push_tokens', 'student_notices', 'attendance_alert_states', 'attendance_warnings', 'class_sessions', 'course_books', 'offerings', 'students', 'batches', 'settings', 'teachers'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
