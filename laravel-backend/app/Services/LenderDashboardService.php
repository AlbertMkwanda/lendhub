<?php

namespace App\Services;

use App\Models\User;
use App\Models\Investment;
use App\Models\Loan;
use App\Models\Transaction;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Collection;

class LenderDashboardService
{
    /**
     * Calculates the lender's proportional share of a single paid amount (principal or interest).
     * Formula: Lender Share = Paid Amount * (Investment Amount / Loan Funded Amount)
     *
     * @param Loan $loan The loan object.
     * @param float $paidAmount The principal or interest amount paid in the repayment.
     * @param float $investedAmount The specific lender's investment amount for this loan.
     * @return float The portion of the repaid amount belonging to the lender, rounded to 2 decimal places.
     */
    private function calculateLenderShare(Loan $loan, float $paidAmount, float $investedAmount): float
    {
        // Loan's total funded amount (the denominator for the ratio)
        $loanFunded = (float) $loan->amount_funded;

        // Safety check to prevent division by zero
        if ($loanFunded <= 0) {
            return 0.00;
        }

        // Calculate the lender's share ratio based on their contribution to the total funded amount
        $shareRatio = $investedAmount / $loanFunded;

        // The lender only gets their share of the repaid amount
        return round($paidAmount * $shareRatio, 2);
    }

    /**
     * Gets summary metrics for the lender dashboard.
     */
    public function getSummaryMetrics(User $lender): array
    {
        // Initialize cumulative totals
        $totalInvested = 0.00;
        $totalInterestEarned = 0.00;
        $totalPrincipalReturned = 0.00;

        // Eager load necessary relations: investments -> loan -> repaymentSchedule (Paid)
        $investments = $lender->investments()
            ->with(['loan' => function ($query) {
                // Select necessary loan columns and eager load all paid repayments
                $query->select('id', 'amount_funded')
                    ->with(['repaymentSchedule' => function ($q) {
                        $q->where('status', 'Paid')
                          ->select('loan_id', 'principal_paid', 'interest_paid');
                    }]);
            }])
            ->get();

        foreach ($investments as $investment) {
            $loan = $investment->loan;

            // Explicitly cast invested amount to float for reliable calculation
            $lenderInvestmentAmount = (float) $investment->invested_amount;

            if (!$loan || (float) $loan->amount_funded <= 0) continue;

            $totalInvested += $lenderInvestmentAmount;

            // Loop through all paid repayment installments for this specific loan
            foreach ($loan->repaymentSchedule as $repayment) {

                // Get the total principal and interest paid in this installment (as floats)
                $repaidPrincipal = (float) $repayment->principal_paid;
                $repaidInterest = (float) $repayment->interest_paid;

                // 1. Calculate the lender's proportional share for principal
                $principalShare = $this->calculateLenderShare(
                    $loan,
                    $repaidPrincipal,
                    $lenderInvestmentAmount // Lender's specific investment
                );

                // 2. Calculate the lender's proportional share for interest
                $interestShare = $this->calculateLenderShare(
                    $loan,
                    $repaidInterest,
                    $lenderInvestmentAmount
                );

                // Accumulate the proportionally calculated shares
                $totalPrincipalReturned += $principalShare;
                $totalInterestEarned += $interestShare;
            }
        }

        // --- 2. Calculate Final Metrics ---

        // Total Returns = Total Principal Returned (capital back) + Total Interest Earned (profit)
        $totalReturns = $totalPrincipalReturned + $totalInterestEarned;

        // Net Returns = Profit only (Interest Earned)
        $netReturns = $totalInterestEarned;

        // Current Portfolio Value = Active Investments + Principal Returned (already recouped capital)
        // Note: We use the *calculated* totalPrincipalReturned here
        $activeInvested = $lender->investments()->whereIn('status', ['Active', 'In Default'])->sum('invested_amount');
        $currentPortfolioValue = $activeInvested + $totalPrincipalReturned;

        // ROI = (Total Returns / Total Invested) × 100
        $currentRoi = $totalInvested > 0 ? ($totalReturns / $totalInvested) * 100 : 0;

        return [
            'total_invested' => number_format($totalInvested, 2),
            'total_returns' => number_format($totalReturns, 2),
            'total_interest_earned' => number_format($netReturns, 2),
            'total_principal_returned' => number_format($totalPrincipalReturned, 2),
            'current_portfolio_value' => number_format($currentPortfolioValue, 2),
            'current_roi' => number_format($currentRoi, 2),
            'withdrawable_balance' => $this->getWithdrawableBalance($lender)['formatted'],
        ];
    }

// ----------------------------------------------------------------------

    /**
     * Gets the list of active investments for the lender.
     */
    public function getInvestmentPortfolio(User $lender): array
    {
        // Load investments and eager load loan details and the next repayment schedule
        $investments = $lender->investments()
            ->with([
                'loan' => function ($query) {
                    $query->select('id', 'purpose', 'annual_percentage_rate', 'term_months', 'risk_rating', 'status');
                },
                'loan.nextRepayment' // Use the relationship defined in the Loan model
            ])
            ->whereIn('status', ['Active', 'In Default']) // Filter by investment status
            ->get();

        // Map the results to a clean format for the frontend
        return $investments->map(function ($investment) {
            $loan = $investment->loan;
            $next = $loan->nextRepayment;

            return [
                'investment_id' => $investment->id,
                'loan_id' => $loan->id,
                'title' => $loan->purpose,
                'amount_invested' => number_format($investment->invested_amount, 2),
                'investment_status' => $investment->status,
                'loan_apr' => $loan->annual_percentage_rate . '%',

                // Fetch next payment details from the schedule
                'next_payment_due' => $next ? $next->due_date->format('Y-m-d') : null,
                'expected_repayment_amount' => $next ? number_format($next->scheduled_amount, 2) : number_format(0.00, 2),
            ];
        })->toArray();
    }

    /**
     * Gets the recent activities (Returns and Investments) for the lender.
     * Note: This aggregation relies on the underlying system (like the RepaymentService) to correctly
     * credit the lender's Transaction ledger, which can then be queried directly for 100% accuracy
     * on recent payouts.
     */
    public function getRecentActivities(User $lender): array
    {
        // 1. Get Recent Returns (Payments Received) - Using Transactions
        $recentReturns = Transaction::where('user_id', $lender->id)
            ->where('type', 'Repayment Payout') // Assuming this transaction type is created by RepaymentService
            ->where('is_successful', true)
            ->with(['loan' => function ($query) {
                $query->select('id', 'purpose');
            }])
            ->select('created_at', 'amount', 'loan_id')
            ->orderBy('created_at', 'desc')
            ->limit(5)
            ->get()
            ->map(function ($transaction) {
                $purpose = $transaction->loan ? $transaction->loan->purpose : 'Unknown Loan';
                return [
                    'date' => $transaction->created_at->format('Y-m-d H:i:s'),
                    'description' => 'Repayment received from loan: ' . $purpose,
                    'type' => 'Return',
                    'amount' => number_format($transaction->amount, 2),
                    'icon' => 'payments',
                    'iconColor' => '#009688', // Teal
                ];
            })->toArray();

        // 2. Get Recent Investments (New Loans Funded)
        $recentInvestments = $lender->investments()
            ->with('loan:id,purpose') // Eager load only the necessary loan info
            ->select('investments.created_at', 'invested_amount', 'loan_id')
            ->orderBy('created_at', 'desc')
            ->limit(5) // Limit the investments
            ->get()
            ->map(function ($investment) {
                return [
                    'date' => $investment->created_at->format('Y-m-d H:i:s'),
                    'description' => 'New investment in loan: ' . $investment->loan->purpose,
                    'type' => 'Investment',
                    'amount' => number_format($investment->invested_amount, 2),
                    'icon' => 'trending-up',
                    'iconColor' => '#3F51B5', // Indigo
                ];
            })->toArray();


        // 3. Merge and Sort Activities
        $combinedActivities = array_merge($recentReturns, $recentInvestments);

        // Sort the combined array by date (most recent first)
        usort($combinedActivities, function ($a, $b) {
            return $b['date'] <=> $a['date'];
        });

        // Take the top 10 activities for the final feed
        return array_slice($combinedActivities, 0, 10);
    }

// ----------------------------------------------------------------------

    /**
     * Gets the recent transaction history (payments received) for the lender.
     * This uses the Transaction table to show the actual funds credited to the lender.
     */
    public function getRecentReturns(User $lender): array
    {
        $recentReturns = Transaction::where('user_id', $lender->id)
            ->where('type', 'Repayment Payout') // Target the proportional payouts
            ->where('is_successful', true)
            ->with(['loan' => function ($query) {
                $query->select('id', 'purpose');
            }])
            ->select('created_at as date', 'amount')
            ->orderBy('date', 'desc')
            ->limit(10)
            ->get();

        return $recentReturns->map(function ($transaction) {
            $purpose = $transaction->loan ? $transaction->loan->purpose : 'Loan Repayment';
            return [
                'description' => 'Payment received: ' . $purpose,
                'type' => 'Return',
                'amount' => number_format($transaction->amount, 2),
                'date' => $transaction->date->format('Y-m-d H:i:s'),
                'icon' => 'payments',
                'iconColor' => '#009688',
            ];
        })->toArray();
    }

    /**
     * Compute the lender's withdrawable balance by reading the account_balance column from the users table.
     *
     * @param User $lender
     * @return array{amount: float, formatted: string}
     */
    public function getWithdrawableBalance(User $lender): array
    {
        // Directly use the account_balance column as requested
        $available = round(max(0, (float) $lender->account_balance), 2);

        return [
            'amount' => $available,
            'formatted' => number_format($available, 2),
        ];
    }
}
