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
        Schema::create('kyc_profiles', function (Blueprint $table) {
            $table->id();

            // Link to the user
            $table->foreignId('user_id')->constrained('users')->onDelete('cascade');
            $table->unique('user_id'); // Each user can only have one KYC profile

            // Overall Status and Level
            $table->string('overall_status')->default('Unverified')
                  ->comment('e.g., Unverified, Pending Review, Verified, Rejected');
            $table->string('verification_level')->default('Level 0')
                  ->comment('e.g., Level 1 (Basic), Level 2 (Identity), Level 3 (Full)');

            // Reviewer and Audit Fields
            $table->dateTime('last_review_date')->nullable();
            $table->foreignId('admin_reviewer_id')->nullable()->constrained('users');
            $table->text('rejection_reason')->nullable();

            // Compliance Fields
            $table->string('aml_screening_status')->default('N/A')
                  ->comment('e.g., Passed, Failed, Exempt');
            $table->boolean('is_kyc_locked')->default(false)
                  ->comment('Prevents user from transacting if true.');

            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('kyc_profiles');
    }
};
