<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('transactions', function (Blueprint $table) {
            // New column to track the lifecycle status of the transaction
            $table->enum('status', ['pending', 'processing', 'success', 'failed', 'cancelled'])
                  ->default('pending')
                  ->after('type'); // Placed after the type column
        });
    }

    public function down(): void
    {
        Schema::table('transactions', function (Blueprint $table) {
            $table->dropColumn('status');
        });
    }
};
