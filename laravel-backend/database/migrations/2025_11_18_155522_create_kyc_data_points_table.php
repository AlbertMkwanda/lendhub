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
        Schema::create('kyc_data_points', function (Blueprint $table) {
            $table->id();

            // Relationships
            $table->foreignId('user_id')->constrained('users')->onDelete('cascade');
            $table->foreignId('source_document_id')->nullable()->constrained('kyc_documents')->onDelete('set null')
                  ->comment('The document used to verify this data point.');

            // Data Point Details
            $table->string('data_key')->index()
                  ->comment('e.g., NATIONAL_ID_NUMBER, DATE_OF_BIRTH, FULL_LEGAL_NAME');
            $table->text('data_value')
                  ->comment('The actual PII value. THIS COLUMN MUST BE ENCRYPTED USING LARAVEL ENCRYPTION.');

            // Verification Status
            $table->string('verification_status')->default('Unverified');
            $table->dateTime('verification_date')->nullable();

            // Compound Index for uniqueness and performance
            $table->unique(['user_id', 'data_key']);

            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('kyc_data_points');
    }
};
