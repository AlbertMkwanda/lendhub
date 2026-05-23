<?php

namespace Database\Seeders;

use App\Models\Loan;
use App\Services\LoanRepaymentService;
use Illuminate\Database\Seeder;

class RepaymentScheduleSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // 1. Get the service. You can use dependency injection here
        $service = new LoanRepaymentService();

        // 2. Iterate over all existing Loans
        $loans = Loan::all();

        foreach ($loans as $loan) {
            // Check if a schedule already exists to prevent duplicates on re-seeding
            if ($loan->repaymentSchedules()->count() > 0) {
                continue;
            }

            // 3. Call the service to generate the schedule for this loan
            $service->generateSchedule($loan);
        }
    }
}
