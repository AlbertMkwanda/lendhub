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
        Schema::create('repayment_schedule', function (Blueprint $table) {
            $table->id();

            // Link to the loan
            $table->foreignId('loan_id')->constrained('loans')->onDelete('cascade');

            // Payment details
            $table->integer('installment_number');
            $table->decimal('scheduled_amount', 10, 2);
            $table->timestamp('due_date');

            // Tracking and status
            $table->decimal('principal_paid', 10, 2)->default(0.00);
            $table->decimal('interest_paid', 10, 2)->default(0.00);
            $table->decimal('fee_paid', 10, 2)->default(0.00);

            // Status of the payment
            $table->enum('status', ['Scheduled', 'Paid', 'Late', 'Missed'])->default('Scheduled');
            $table->timestamp('payment_date')->nullable();

            $table->timestamps();

            // Ensure quick lookup for the next payment on a specific loan
            $table->unique(['loan_id', 'installment_number']);
        });
    }

    /**
     * Reverse the migrations.
     *
     * @return void
     */
    public function down()
    {
        Schema::dropIfExists('repayment_schedule');
    }
};
