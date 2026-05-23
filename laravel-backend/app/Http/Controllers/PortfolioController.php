<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\Investment;
use App\Models\Loan;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Models\RepaymentSchedule;
use Illuminate\Database\Eloquent\Builder;

class PortfolioController extends Controller
{
    /**
     * Retrieves the portfolio data specific to the authenticated user's role (Lender or Borrower).
     *
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function getPortfolio(Request $request)
    {
        /** @var \App\Models\User $user */
        $user = $request->user();
        if (!$user) {
            return response()->json(['error' => 'Unauthenticated or Token Invalid'], 401);
        }
        $userId = $user->id;

        // --------------------------------------------------------------------
        // Borrower Portfolio Logic
        // --------------------------------------------------------------------
        if ($user->profile_type === User::PROFILE_TYPE_BORROWER) {
            return $this->getBorrowerPortfolio($userId);
        }

        // --------------------------------------------------------------------
        // Lender Portfolio Logic
        // --------------------------------------------------------------------
        if ($user->profile_type === User::PROFILE_TYPE_LENDER) {
            return $this->getLenderPortfolio($userId);
        }

        // Fallback for unexpected profile types
        return response()->json(['error' => 'Unsupported profile type for portfolio view.'], 403);
    }

    /**
     * Calculates and returns portfolio data for a Lender.
     *
     * @param int $lenderId
     * @return \Illuminate\Http\JsonResponse
     */
    private function getLenderPortfolio(int $lenderId)
    {
        // A. Summary Calculations (Kept consistent with previous logic)
        $totalInvested = Investment::where('lender_id', $lenderId)->sum('invested_amount');

        $totalInterestReceived = DB::table('investments as i')
            ->join('repayment_schedule as r', 'i.loan_id', '=', 'r.loan_id')
            ->where('i.lender_id', $lenderId)
            ->where('r.status', 'Paid')
            ->sum('r.interest_paid');

        $defaultedValue = Investment::where('lender_id', $lenderId)
            ->where('status', 'Defaulted')
            ->sum('invested_amount');

        $netProfit = $totalInterestReceived;
        $netRoi = ($totalInvested > 0) ? ($netProfit / $totalInvested) * 100 : 0;


        // B. Detailed Investments (Updated to include sorting and limit)
        $baseInvestmentsQuery = Investment::select(
                'investments.id',
                'investments.loan_id',
                'investments.invested_amount',
                'investments.expected_return',
                'investments.start_date',
                'investments.status',
                'l.risk_rating',
                'l.purpose as title',
                'l.amount_funded'
            )
            ->join('loans as l', 'investments.loan_id', '=', 'l.id')
            ->where('investments.lender_id', $lenderId)
            ->where('investments.status', '!=', 'Pending')
            // NEW: Order by creation date descending
            ->orderBy('investments.created_at', 'desc')
            // NEW: Limit to 50
            ->limit(50);

        $investments = $baseInvestmentsQuery->get();

        // 2. Find the next due date for each investment
        $investments->map(function ($investment) {
            // Find the single next unpaid installment for this loan
            $nextInstallment = DB::table('repayment_schedule')
                ->where('loan_id', $investment->loan_id)
                ->where('status', 'Scheduled')
                ->orderBy('due_date', 'asc')
                ->first();

            $investment->nextDue = $nextInstallment ? $nextInstallment->due_date : null;
            $investment->status = ucwords(str_replace('_', ' ', $investment->status));

            return $investment;
        });

        // C. Format and Return the Response (Format remains unchanged)
        return response()->json([
            'summary' => [
                'total_invested' => number_format($totalInvested, 2, '.', ''),
                'total_returns' => number_format($netProfit, 2, '.', ''),
                'defaulted_value' => number_format($defaultedValue, 2, '.', ''),
                'positive_roi' => number_format($netRoi, 2, '.', ''),
            ],
            'investments' => $investments,
        ], 200);
    }

    /**
     * Calculates and returns portfolio data for a Borrower.
     *
     * @param int $borrowerId
     * @return \Illuminate\Http\JsonResponse
     */
    private function getBorrowerPortfolio(int $borrowerId)
    {
        // 1. Fetch all loans for the borrower (Updated to include all loan schema fields, sorted, and limited)
        $loans = Loan::where('borrower_id', $borrowerId)
            ->select(
                'id',
                'borrower_id',
                'amount_requested',
                'amount_funded',
                'annual_percentage_rate',
                'term_months',
                'risk_rating',
                'purpose',
                'status',
                'funding_deadline',
                // Assuming these exist based on the Loan model fillable/casts, and to provide the 'full schema'
                'guarantor_id',
                'guarantor_required',
                'created_at',
                'updated_at'
            )
            // NEW: Order by creation date descending
            ->orderBy('created_at', 'desc')
            // NEW: Limit to 50 loans
            ->limit(50)
            ->get();

        // 2. Calculate Total Outstanding Balance (Unchanged logic)
        $totalOutstandingBalance = DB::table('repayment_schedule as rs')
            ->join('loans as l', 'rs.loan_id', '=', 'l.id')
            ->where('l.borrower_id', $borrowerId)
            ->where('rs.status', 'Scheduled')
            ->sum('rs.scheduled_amount');

        // 3. Format and Return the Response
        return response()->json([
            'summary' => [
                'total_outstanding_balance' => number_format($totalOutstandingBalance, 2, '.', ''),
            ],
            'loans' => $loans->map(function ($loan) {
                // Determine next repayment date/amount for each loan for detailed view
                $nextRepayment = $loan->repaymentSchedule()
                    ->where('status', 'Scheduled')
                    ->select('scheduled_amount', 'due_date')
                    ->oldest('due_date')
                    ->first();

                // Map all selected fields, ensuring type consistency for API response
                return [
                    'id'                     => (int) $loan->id,
                    'borrower_id'            => (int) $loan->borrower_id,
                    'amount_requested'       => (float) $loan->amount_requested,
                    'amount_funded'          => (float) $loan->amount_funded,
                    'annual_percentage_rate' => (float) $loan->annual_percentage_rate,
                    'term_months'            => (int) $loan->term_months,
                    'risk_rating'            => $loan->risk_rating,
                    'purpose'                => $loan->purpose,
                    'status'                 => ucwords(str_replace('_', ' ', $loan->status)),
                    'funding_deadline'       => $loan->funding_deadline ? $loan->funding_deadline->format('Y-m-d H:i:s') : null,
                    'guarantor_id'           => $loan->guarantor_id,
                    'guarantor_required'     => (bool) $loan->guarantor_required,
                    'created_at'             => $loan->created_at->format('Y-m-d H:i:s'),
                    'updated_at'             => $loan->updated_at->format('Y-m-d H:i:s'),
                    // Derived repayment fields
                    'next_repayment_amount'  => $nextRepayment ? (float) $nextRepayment->scheduled_amount : 0,
                    'next_repayment_date'    => $nextRepayment ? $nextRepayment->due_date : null,
                ];
            }),
        ], 200);
    }
}