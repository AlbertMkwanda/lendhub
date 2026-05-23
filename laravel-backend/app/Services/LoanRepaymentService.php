<?php

namespace App\Services;

use App\Models\Loan;
use App\Models\RepaymentSchedule;
use Carbon\Carbon;

class LoanRepaymentService
{
    public function generateSchedule(Loan $loan): void
    {
        // Use the actual database column names for principal and rate
        $principal = $loan->amount_funded;
        $term = $loan->term_months;

        // Use the actual database column name
        $interestRate = $loan->annual_percentage_rate / 100; // Convert to decimal (e.g., 0.10 for 10%)
        $monthlyRate = $interestRate / 12;

        // **A: Calculate the Fixed Monthly Repayment Amount**

        $monthlyPayment = 0.00;

        // --- FIX: Handle Division by Zero (0% APR) ---
        if ($monthlyRate == 0) {
            // Simple interest loan (0% APR): principal divided equally over the term
            $monthlyPayment = round($principal / $term, 2);
        } else {
            // Standard Amortization Formula for interest-bearing loans
            $denominator = (1 - pow(1 + $monthlyRate, -$term));

            // This check isn't strictly necessary after the $monthlyRate check,
            // but is a safe guard. If $denominator is 0, $monthlyRate was 0.
            if ($denominator != 0) {
                $monthlyPayment = ($principal * $monthlyRate) / $denominator;
                $monthlyPayment = round($monthlyPayment, 2);
            }
        }
        // ---------------------------------------------

        $date = Carbon::parse($loan->disbursement_date);
        $remainingBalance = $principal;

        // **B: Loop to Create Repayment Schedule Records**
        for ($i = 1; $i <= $term; $i++) {
            $date->addMonth();

            // Interest is always calculated on the remaining balance at the start of the period
            // This calculation works even when $monthlyRate is 0
            $interestPaid = round($remainingBalance * $monthlyRate, 2);

            // For the final month, we calculate the required principal and payment
            if ($i == $term) {
                // The final principal paid is the remaining balance
                $principalPaid = round($remainingBalance, 2);
                $finalPayment = round($principalPaid + $interestPaid, 2);

                $repaymentAmount = $finalPayment;
                $remainingBalance = 0.00; // Balance cleared
            } else {
                // For all other months, use the fixed monthly payment
                $repaymentAmount = $monthlyPayment;

                // Principal paid is the monthly payment minus interest
                $principalPaid = round($repaymentAmount - $interestPaid, 2);

                // Update remaining balance
                $remainingBalance = round($remainingBalance - $principalPaid, 2);

                // Safety adjustment for slight floating-point errors, ensuring balance doesn't become tiny negative
                if ($remainingBalance < 0) {
                    $principalPaid += $remainingBalance; // Adjust principal down
                    $remainingBalance = 0.00;
                }
            }

            RepaymentSchedule::create([
                'loan_id' => $loan->id,
                'installment_number' => $i, // <--- Add this field based on your schema

                // --- CORRECTED COLUMN NAMES BELOW ---
                'scheduled_amount' => $repaymentAmount, // Corrected from 'repayment_amount'
                'principal_paid' => $principalPaid,     // Corrected from 'principal_amount'
                'interest_paid' => $interestPaid,       // Corrected from 'interest_amount'
                // --- END CORRECTIONS ---

                'due_date' => $date->toDateString(), // Due date logic remains the same
                'status' => 'Scheduled',
                // 'fee_paid' will default to 0.00 if not included
                // 'payment_date' is nullable, so it's fine to omit
            ]);
        }
    }
}
