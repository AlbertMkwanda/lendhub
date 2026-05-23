<?php

namespace App\Services;

use App\Models\User;
use App\Models\Loan;
use App\Models\Transaction;
use App\Models\RepaymentSchedule;
use Illuminate\Support\Collection;
use Carbon\Carbon; // 🔑 ADDED: Needed for date math

class BorrowerDashboardService
{
    /**
     * Gets summary metrics for the borrower dashboard.
     */
    public function getSummaryMetrics(User $user): array
    {
        // Calculate the true outstanding balance: Total Funded - Total Repaid
        $totalFunded = $user->loans()
                             ->whereIn('status', ['Funded', 'Active'])
                             ->sum('amount_funded');

        // Get all successful repayment transactions made by the borrower
        $totalRepaid = Transaction::where('user_id', $user->id)
                                    ->where('type', 'Loan Repayment')
                                    ->where('is_successful', true)
                                    ->sum('amount');

        $totalBalance = max(0, $totalFunded+$totalRepaid);//Total Repaid is normally in Negative so an addition does the job


        return [
            // ✅ REQUESTED: Include the user's withdrawable account balance
            'withdrawable_balance' => number_format($user->account_balance, 2),
            'total_loan_balance' => number_format($totalBalance, 2),
            'balance_change_percentage' => 3.5, // Placeholder
            'balance_change_direction' => 'down', // Placeholder
        ];
    }

// -------------------------------------------------------------
// HELPER FUNCTION FOR LOAN PORTFOLIO CALCULATIONS
// -------------------------------------------------------------

    /**
     * Helper to find the date after the last fully paid installment.
     */
    protected function getLastPaidRepaymentDate(Loan $loan): ?Carbon
    {
        // Find the most recent installment that has been marked as 'Paid'
        $lastPaid = RepaymentSchedule::where('loan_id', $loan->id)
                                    ->where('status', 'Paid')
                                    ->orderBy('due_date', 'desc')
                                    ->first();

        // If there's a last paid installment, the check period starts the day AFTER its due date.
        if ($lastPaid) {
            return $lastPaid->due_date->copy()->addDay();
        }

        // Fallback: If no repayment schedule items are paid, the check period starts
        // from the loan's creation date (assuming funds were disbursed around then).
        return $loan->created_at;
    }


    /**
     * Gets the current loan portfolio for the borrower.
     */
    public function getLoanPortfolio(User $user): array
    {
        $loans = $user->loans()
                      ->with(['transactions' => function ($query) {
                          $query->where('type', 'Loan Repayment')
                                ->where('is_successful', true); // Only successful payments
                      }, 'nextRepayment']) // Eager load transactions and next repayment schedule
                      ->whereIn('status', ['Funded', 'Active', 'Late']) // Only relevant statuses
                      ->get();

        return $loans->map(function ($loan) {
            // 1. ✅ REQUESTED: Calculate Current Balance (Outstanding Balance)
            $totalRepaid = $loan->transactions->sum('amount');
            $currentBalance = max(0, $loan->amount_funded - $totalRepaid);

            // 2. ✅ REQUESTED: Determine Next Repayment Amount (Scheduled - Partial Payments)
            $nextSchedule = $loan->nextRepayment;

            $nextRepaymentAmount = 0.00;
            $nextRepaymentDate = null;
            $status = $loan->status;

            if ($nextSchedule) {
                $scheduledAmount = $nextSchedule->scheduled_amount;
                $nextRepaymentDate = $nextSchedule->due_date->format('Y-m-d');

                // Determine the period start date for checking partial payments
                $periodStartDate = $this->getLastPaidRepaymentDate($loan);
                $periodEndDate = $nextSchedule->due_date->copy()->endOfDay(); // Check up to the end of the due date

                // Sum partial payments made in the current installment period
                $partialPayments = Transaction::where('loan_id', $loan->id)
                                            ->where('type', 'Loan Repayment')
                                            ->where('is_successful', true)
                                            ->whereBetween('transaction_date', [$periodStartDate, $periodEndDate])
                                            ->sum('amount');

                // Calculate the remaining amount due
                $remainingDue = max(0, $scheduledAmount - $partialPayments);

                $nextRepaymentAmount = $remainingDue;

                // Simple check to ensure status reflects reality if loan is past due
                if ($remainingDue > 0 && $nextSchedule->due_date->isPast()) {
                     $status = 'Late';
                }
            }


            return [
                'id' => $loan->id,
                'title' => $loan->purpose, // Assuming 'purpose' is the loan title
                'current_balance' => number_format($currentBalance, 2),
                'next_repayment_amount' => number_format($nextRepaymentAmount, 2),
                'next_repayment_date' => $nextRepaymentDate,
                'status' => $status,
            ];
        })->toArray();
    }


    /**
     * Gets the repayment history for the borrower.
     */
    public function getRepaymentHistory(User $user): array
    {
        // get borrower loan IDs
        $loanIds = Loan::where('borrower_id', $user->id)->pluck('id')->all();

        // fetch repayments tied to those loans
        $transactions = Transaction::whereIn('loan_id', $loanIds)
                                   ->where('type', 'Loan Repayment')
                                   ->where('is_successful', true)
                                   ->with('loan:id,purpose')
                                   ->orderBy('transaction_date', 'desc')
                                   ->limit(10)
                                   ->get();

        return $transactions->map(function ($transaction) {
            // Default icons/colors for successful repayment transactions
            $icon = 'payment';
            $iconColor = '#4CAF50'; // ACCENT_GREEN

            return [
                'id' => $transaction->id,
                'description' => 'Repayment for ' . ($transaction->loan->purpose ?? 'Unknown Loan'),
                'amount' => number_format($transaction->amount, 2),
                'type' => $transaction->type,
                'date' => $transaction->transaction_date->toDateTimeString(),
                'icon' => $icon,
                'iconColor' => $iconColor,
            ];
        })->toArray();
    }
}
