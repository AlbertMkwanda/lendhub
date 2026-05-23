<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use App\Models\User;
use App\Models\Loan;
use Carbon\Carbon;
use Faker\Factory as Faker;

class TransactionSeeder extends Seeder
{
    public function run(): void
    {
        // Delete existing transactions
        DB::table('transactions')->delete();

        $faker = Faker::create();
        $transactions = [];

        // Get all relevant users (Lenders & Borrowers) and active/default loans
        $allUserIds = User::pluck('id');
        $lenderIds = User::where('profile_type', 'lender')->pluck('id');
        $borrowerIds = User::where('profile_type', 'borrower')->pluck('id');
        $repayableLoans = Loan::whereIn('status', ['Active', 'Default'])
                                ->with('borrower:id') // Eager load borrower for easy access
                                ->get();

        if ($allUserIds->isEmpty() || $repayableLoans->isEmpty()) {
            echo "🚨 WARNING: Users or Repayable Loans not found. Ensure UserSeeder and LoanSeeder ran first.\n";
            return;
        }

        // ----------------------------------------------------------------------
        // 1. Generate LENDER Transactions (Deposits/Withdrawals)
        // ----------------------------------------------------------------------
        foreach ($lenderIds as $lenderId) {
            // Initial Deposit (all lenders)
            $initialDepositDate = Carbon::now()->subMonths(rand(6, 18));
            $transactions[] = [
                'user_id' => $lenderId,
                'loan_id' => null,
                'amount' => $faker->randomFloat(2, 500, 50000), // Large initial deposit
                'type' => 'Deposit',
                'transaction_date' => $initialDepositDate,
                'is_successful' => true,
                'reference_id' => 'DEP-' . uniqid($lenderId),
                'created_at' => $initialDepositDate,
                'updated_at' => Carbon::now(),
            ];

            // Some withdrawals and smaller deposits
            for ($i = 0; $i < $faker->numberBetween(1, 5); $i++) {
                $type = $faker->randomElement(['Deposit', 'Withdrawal']);
                $amount = $faker->randomFloat(2, 50, 500);
                $amount = $type === 'Withdrawal' ? -$amount : $amount;
                $date = $initialDepositDate->copy()->addMonths(rand(1, 5))->addDays(rand(1, 25));

                $transactions[] = [
                    'user_id' => $lenderId,
                    'loan_id' => null,
                    'amount' => $amount,
                    'type' => $type,
                    'transaction_date' => $date,
                    'is_successful' => true,
                    'reference_id' => ($type === 'Deposit' ? 'SDEP-' : 'SWITH-') . uniqid($lenderId),
                    'created_at' => $date,
                    'updated_at' => Carbon::now(),
                ];
            }
        }

        // ----------------------------------------------------------------------
        // 2. Generate LOAN REPAYMENTS (using RepaymentSchedule data)
        // We'll simulate 3 past payments for each active/default loan.
        // ----------------------------------------------------------------------
        foreach ($repayableLoans as $loan) {
            // Get the borrower ID (assuming the Loan model has a 'borrower_id')
            $borrowerId = $loan->borrower_id;
            $currentDate = Carbon::now();

            // Simulate 3 past repayments
            for ($i = 1; $i <= 3; $i++) {
                $paymentDate = $currentDate->copy()->subMonths($i)->subDays(rand(0, 5));
                $repaymentAmount = $faker->randomFloat(2, 50, 300); // Simulate a payment amount

                // TRANSACTION 1: Borrower making the repayment (negative amount)
                $transactions[] = [
                    'user_id' => $borrowerId,
                    'loan_id' => $loan->id,
                    'amount' => -$repaymentAmount, // Borrower's balance decreases
                    'type' => 'Loan Repayment',
                    'transaction_date' => $paymentDate,
                    'is_successful' => true,
                    'reference_id' => 'BRP-' . $loan->id . '-' . $i,
                    'created_at' => $paymentDate,
                    'updated_at' => Carbon::now(),
                ];

                // TRANSACTION 2: System distributing the repayment to lenders (positive amount)
                // This simulates the actual payout to the platform (if needed for tracking)
                $transactions[] = [
                    'user_id' => $lenderIds->random(), // Assign to a random lender for tracking
                    'loan_id' => $loan->id,
                    'amount' => $repaymentAmount, // Lender's balance increases
                    'type' => 'Repayment Payout',
                    'transaction_date' => $paymentDate->copy()->addHours(2),
                    'is_successful' => true,
                    'reference_id' => 'LPP-' . $loan->id . '-' . $i,
                    'created_at' => $paymentDate->copy()->addHours(2),
                    'updated_at' => Carbon::now(),
                ];
            }
        }

        // ----------------------------------------------------------------------
        // 3. Generate LOAN DISBURSEMENTS (Borrower getting the funds)
        // ----------------------------------------------------------------------
        foreach ($repayableLoans as $loan) {
            if ($loan->status === 'Active' || $loan->status === 'Default') {
                $borrowerId = $loan->borrower_id;
                $disbursementDate = $loan->created_at->copy()->addDays(rand(1, 5));

                $transactions[] = [
                    'user_id' => $borrowerId,
                    'loan_id' => $loan->id,
                    'amount' => $loan->amount_funded, // Borrower's balance increases by funded amount
                    'type' => 'Loan Disbursement',
                    'transaction_date' => $disbursementDate,
                    'is_successful' => true,
                    'reference_id' => 'LD-' . $loan->id,
                    'created_at' => $disbursementDate,
                    'updated_at' => Carbon::now(),
                ];
            }
        }


        // Insert all generated transactions
        DB::table('transactions')->insert($transactions);

        echo "✅ Generated " . count($transactions) . " comprehensive transactions.\n";
    }
}
