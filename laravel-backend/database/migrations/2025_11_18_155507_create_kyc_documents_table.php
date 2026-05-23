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
        Schema::create('kyc_documents', function (Blueprint $table) {
            $table->id();

            // Relationships
            $table->foreignId('user_id')->constrained('users')->onDelete('cascade');
            // Document may be linked to a specific loan application, but not mandatory
            $table->foreignId('loan_id')->nullable()->constrained('loans')->onDelete('set null');

            // File Information (Metadata)
            $table->string('document_type')->index()
                  ->comment('e.g., GOVT_ID_FRONT, PAY_SLIP, PROOF_OF_ADDRESS');
            $table->string('storage_path', 512)->unique()
                  ->comment('The path to the file in S3/disk (MUST be a secure, non-guessable path)');
            $table->string('file_name')->comment('The original name of the file.');
            $table->string('mime_type', 100);
            $table->string('file_hash', 64)->nullable()
                  ->comment('SHA-256 hash to detect duplicates or tampering.');

            // Verification Status
            $table->string('verification_status')->index()->default('Pending')
                  ->comment('e.g., Pending, Verified, Rejected, Expired');
            $table->text('rejection_reason')->nullable();
            $table->date('expires_at')->nullable()
                  ->comment('Expiry date of the actual document (e.g., ID card).');

            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('kyc_documents');
    }
};
