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
        Schema::create('investments', function (Blueprint $table) {
            $table->id();

            // Foreign Keys
            $table->foreignId('lender_id')->constrained('users')->onDelete('cascade');
            $table->foreignId('loan_id')->constrained('loans')->onDelete('cascade');

            // Financial Data
            $table->decimal('invested_amount', 10, 2);
            $table->decimal('expected_return', 10, 2)->nullable(); // Total expected principal + interest

            // Status and Tracking
            $table->date('start_date');
            $table->enum('status', ['Pending Funding','Active', 'Complete', 'In Default'])->default('Active');

            $table->timestamps();

            // Ensure a lender can only invest once per loan (or use composite key if multiple investments are allowed)
            $table->unique(['lender_id', 'loan_id']);
        });
    }

    /**
     * Reverse the migrations.
     *
     * @return void
     */
    public function down()
    {
        Schema::dropIfExists('investments');
    }
};
