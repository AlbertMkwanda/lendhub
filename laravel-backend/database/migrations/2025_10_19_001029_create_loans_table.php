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
        Schema::create('loans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('borrower_id')->constrained('users')->onDelete('cascade');
            $table->decimal('amount_requested', 10, 2);
            $table->decimal('amount_funded', 10, 2)->default(0.00);
            $table->decimal('annual_percentage_rate', 5, 2);
            $table->integer('term_months');
            $table->string('risk_rating', 5); // e.g., A+, B, C
            $table->string('purpose');
            $table->enum('status', ['Pending', 'Funded', 'Active', 'Paid Off', 'Default','Cancelled','Draft'])->default('Pending');
            $table->timestamp('funding_deadline');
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
        Schema::dropIfExists('loans');
    }
};
