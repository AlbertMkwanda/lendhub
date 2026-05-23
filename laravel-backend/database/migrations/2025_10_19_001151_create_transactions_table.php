<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * @return void
     */
    public function up()
    {
        Schema::create('transactions', function (Blueprint $table) {
            $table->id();

            // Foreign Keys
            // The user who made or received the transaction (lender for deposit, borrower for repayment)
            $table->foreignId('user_id')->constrained('users')->onDelete('cascade');
            // Loan ID is nullable, as deposits and withdrawals are not tied to a specific loan
            $table->foreignId('loan_id')->nullable()->constrained('loans')->onDelete('set null');

            // Financial Data
            $table->decimal('amount', 10, 2);

            // Type of movement
            $table->enum('type', [
                'Deposit',
                'Withdrawal',
                'Loan Repayment',
                'Interest Payout',
                'Principal Repayment',
                'Loan Disbursement',
                'Repayment Payout',
                'Fee'
            ]);

            // Status and Metadata
            $table->timestamp('transaction_date');
            $table->boolean('is_successful')->default(true);
            $table->string('reference_id')->unique(); // Unique ID for external payment processor tracking

            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     *
     * @return void
     */
    public function down()
    {
        Schema::dropIfExists('transactions');
    }
};
