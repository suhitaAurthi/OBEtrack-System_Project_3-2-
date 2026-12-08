<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A teacher's designation and e-mail are filled in when the department
 * gives them; until then they stay empty instead of a made-up value.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('teachers', function (Blueprint $table) {
            $table->string('designation')->nullable()->default(null)->change();
            $table->string('email')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('teachers', function (Blueprint $table) {
            $table->string('designation')->nullable(false)->default('Lecturer')->change();
            $table->string('email')->nullable(false)->change();
        });
    }
};
