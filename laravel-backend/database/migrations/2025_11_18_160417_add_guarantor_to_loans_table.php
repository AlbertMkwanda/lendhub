<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('loans', function (Blueprint $table) {
            // Add a nullable foreign key to the users table for the guarantor
            // It links to the 'users' table and will be set to NULL if the guarantor user is deleted.
            $table->foreignId('guarantor_id')
                  ->nullable()
                  ->constrained('users')
                  ->onDelete('set null')
                  ->after('borrower_id')
                  ->comment('FK to the user acting as the guarantor for this loan.');

            // Flag to track if the platform required a guarantor for this loan
            $table->boolean('guarantor_required')
                  ->default(false)
                  ->after('risk_rating')
                  ->comment('Set to true if a guarantor was a requirement for approval.');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('loans', function (Blueprint $table) {
            // Always drop the foreign key constraint first
            $table->dropConstrainedForeignId('guarantor_id');
            // Then drop the column
            $table->dropColumn('guarantor_required');
        });
    }
};
