<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use App\Models\User;
use Carbon\Carbon;
use Faker\Factory as Faker; // 1. Import Faker

class LoanSeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * @return void
     */
    public function run(): void
    {
        // Delete existing loans
        DB::table('loans')->delete();

        // Initialize Faker
        $faker = Faker::create();

        // 1. Get ALL user IDs with the 'borrower' profile type
        $borrowerIds = User::where('profile_type', 'borrower')->pluck('id');

        if ($borrowerIds->isEmpty()) {
            echo "🚨 WARNING: No users with 'borrower' profile_type found. Please check UserSeeder.\n";
            return;
        }

        $loans = [];

        // Loan Purposes for variety
        $loanPurposes = [
            'Debt Consolidation', 'Home Improvement', 'Medical Expenses', 'Business Expansion',
            'Education Funding', 'Car Repair', 'Vacation', 'Wedding Expenses', 'Emergency Funds'
        ];

        // Risk Ratings and corresponding APR ranges
        $riskData = [
            'A' => ['min_apr' => 8.00, 'max_apr' => 12.00],
            'B' => ['min_apr' => 12.01, 'max_apr' => 15.00],
            'C' => ['min_apr' => 15.01, 'max_apr' => 19.00],
            'D' => ['min_apr' => 19.01, 'max_apr' => 25.00],
        ];
        $riskRatings = array_keys($riskData);

        // ---------------------------------------------
        // 2. Generate 100 Random Loans
        // ---------------------------------------------
        $numLoans = 100;
        for ($i = 0; $i < $numLoans; $i++) {
            // Determine Risk and APR
            $riskRating = $faker->randomElement($riskRatings);
            $apr = $faker->randomFloat(2, $riskData[$riskRating]['min_apr'], $riskData[$riskRating]['max_apr']);

            // Determine Loan Amounts
            $amountRequested = $faker->randomElement([500, 1000, 2500, 5000, 10000, 20000]) * 1.00;
            $amountFunded = 0.00;
            $status = 'Draft'; // Default status before funding starts

            // Randomly set status and funded amount for variety
            $randStatus = $faker->numberBetween(1, 100);

            if ($randStatus < 40) { // 40% chance of being Active (Funded)
                $status = 'Active';
                $amountFunded = $amountRequested;
            } elseif ($randStatus < 70) { // 30% chance of being Pending (In Funding)
                $status = 'Pending';
                // Fund 10% to 95% of the requested amount
                $fundedPercentage = $faker->randomFloat(2, 0.10, 0.95);
                $amountFunded = round($amountRequested * $fundedPercentage, 2);
            } elseif ($randStatus < 80) { // 10% chance of being Default
                $status = 'Default';
                $amountFunded = $amountRequested;
            } else { // 20% chance of being Draft or Cancelled
                $status = $faker->randomElement(['Draft', 'Cancelled']);
                $amountFunded = 0.00;
            }

            // Random dates
            $createdAt = Carbon::now()->subMonths(rand(1, 24))->subDays(rand(1, 30));
            $fundingDeadline = $createdAt->copy()->addDays(rand(7, 30));

            $loans[] = [
                'borrower_id' => $borrowerIds->random(),
                'amount_requested' => $amountRequested,
                'amount_funded' => $amountFunded,
                'annual_percentage_rate' => $apr,
                'term_months' => $faker->randomElement([6, 12, 24, 36, 60]),
                'risk_rating' => $riskRating,
                'purpose' => $faker->randomElement($loanPurposes),
                'status' => $status,
                'funding_deadline' => $fundingDeadline,
                'created_at' => $createdAt,
                'updated_at' => Carbon::now(),
            ];
        }

        // 3. Insert all 100 loans
        DB::table('loans')->insert($loans);
    }
}
