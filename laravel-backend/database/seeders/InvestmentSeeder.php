<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use App\Models\User;
use App\Models\Loan;
use Carbon\Carbon;
use Faker\Factory as Faker;

class InvestmentSeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * @return void
     */
    public function run(): void
    {
        // Delete existing investments
        DB::table('investments')->delete();

        // Initialize Faker
        $faker = Faker::create();

        // 1. Get ALL Lender IDs (users with 'lender' profile_type)
        $lenderIds = User::where('profile_type', 'lender')->pluck('id');

        // 2. Get ALL loans that are potentially investable (Active, Pending, Default)
        $investableLoans = Loan::whereIn('status', ['Active', 'Pending', 'Default'])->get();

        if ($lenderIds->isEmpty() || $investableLoans->isEmpty()) {
            echo "🚨 WARNING: No Lenders or Investable Loans found. Ensure UserSeeder and LoanSeeder ran first.\n";
            return;
        }

        $investments = [];
        $baseInvestmentAmount = 100.00; // Minimum investment block

        // ---------------------------------------------
        // 3. Generate Investments
        // ---------------------------------------------

        foreach ($investableLoans as $loan) {
            $currentFunded = 0.00;
            $remainingToFund = $loan->amount_requested;

            // Use the loan's *already funded* amount as the starting point for investment tracking
            // Since we're seeding, we'll try to match the Loan's amount_funded by creating investments.

            // Determine how many lenders will invest in this loan (at least 1, up to 5)
            $numLenders = $faker->numberBetween(1, min(5, $lenderIds->count()));
            $lenders = $faker->randomElements($lenderIds->toArray(), $numLenders);

            // Calculate the total investment target for this loan based on its status
            $targetInvestmentAmount = $loan->amount_funded;

            // If the loan is 'Pending', we only seed investments up to the 'amount_funded'
            // If the loan is 'Active' or 'Default', we seed investments up to 'amount_requested' (since it's fully funded)
            if ($loan->status === 'Active' || $loan->status === 'Default') {
                $targetInvestmentAmount = $loan->amount_requested;
            }

            // Distribute the target investment amount among the selected lenders
            $investedAmounts = [];
            $totalDistributed = 0;
            for ($i = 0; $i < $numLenders; $i++) {
                // If it's the last lender, assign the remainder
                if ($i === $numLenders - 1) {
                    $investedAmount = $targetInvestmentAmount - $totalDistributed;
                } else {
                    // Distribute a random chunk, ensuring we don't exceed the target
                    $remaining = $targetInvestmentAmount - $totalDistributed;
                    // Min investment: $100 or the remainder, Max investment: 50% of the remaining
                    $investedAmount = $faker->randomFloat(2, $baseInvestmentAmount, min($remaining, $remaining * 0.5));
                }

                if ($investedAmount > 0) {
                    $investedAmounts[] = round($investedAmount, 2);
                    $totalDistributed += $investedAmount;
                }
            }

            // Now create the investment records
            for ($i = 0; $i < count($lenders); $i++) {
                $lenderId = $lenders[$i];
                $investedAmount = $investedAmounts[$i] ?? 0;

                if ($investedAmount <= 0) continue;

                // Calculate a simple expected return (simplified linear projection)
                $expectedReturnRate = $loan->annual_percentage_rate / 100;
                $expectedInterest = $investedAmount * $expectedReturnRate * ($loan->term_months / 12);
                $expectedReturn = $investedAmount + $expectedInterest;
                $expectedReturn = round($expectedReturn, 2);

                // Determine investment status based on the loan status
                $investmentStatus = 'Active';
                if ($loan->status === 'Default') {
                     $investmentStatus = 'In Default';
                } elseif ($loan->status === 'Pending') {
                     $investmentStatus = 'Pending Funding';
                }

                // Random date of investment
                $startDate = $loan->created_at->copy()->addDays(rand(1, 10))->subHours(rand(1, 24));

                $investments[] = [
                    'lender_id' => $lenderId,
                    'loan_id' => $loan->id,
                    'invested_amount' => $investedAmount,
                    'expected_return' => $expectedReturn,
                    'start_date' => $startDate,
                    'status' => $investmentStatus,
                    'created_at' => $startDate,
                    'updated_at' => Carbon::now(),
                ];
            }
        }

        // 4. Insert all generated investments
        DB::table('investments')->insert($investments);

        echo "✅ Generated " . count($investments) . " investments across " . $investableLoans->count() . " loans.\n";
    }
}
