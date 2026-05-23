<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\Loan;
use App\Models\User;
use App\Models\Investment;
use App\Models\RepaymentSchedule;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Database\Eloquent\ModelNotFoundException;

class InvestmentController extends Controller
{
    /**
     * Retrieve ALL detailed information for a specific loan, scoped by an Investment ID.
     * Endpoint: GET /api/investments/{id} (Assuming the route is changed to use Investment ID)
     *
     * @param  int  $id  The ID of the Investment.
     * @return \Illuminate\Http\JsonResponse
     */
    public function show($id)
    {
        $lender = Auth::user();

        // 1. Authorization & Fetch Investment: Find the investment by its ID AND scope it to the current lender.
        // This ensures the current user owns the investment they are trying to view.
        try {
            $investment = Investment::select('id', 'loan_id', 'invested_amount', 'expected_return', 'status')
                ->where('lender_id', $lender->id)
                ->findOrFail($id); // Use findOrFail on the Investment ID

        } catch (ModelNotFoundException $e) {
            // Returns 404 if the investment isn't found OR the current user is unauthorized.
            return response()->json(['message' => 'Investment not found or unauthorized.'], 404);
        }

        // 2. Determine the Loan ID from the found investment
        $loanId = $investment->loan_id;

        // 3. Fetch Core Loan and Related Data (Eager Loading)
        try {
            // Eager load the borrower and the full repayment schedule
            $loan = Loan::with([
                // Fetches only ID and Name from the 'users' table for the borrower
                'borrower:id,name',
                // Fetches the full repayment schedule, ensuring the relationship name matches the method in Loan.php
                'repaymentSchedule' => function ($query) {
                    $query->orderBy('installment_number', 'asc');
                }
            ])->findOrFail($loanId); // Use the Loan ID from the investment record

        } catch (ModelNotFoundException $e) {
            // Should not happen if data integrity is maintained, but handles the edge case.
            return response()->json(['message' => 'Associated Loan details not found.'], 404);
        }

        // 4. Process Repayment Data (Remaining logic is the same)
        $repayments = [];
        $nextRepayment = null;

        if ($loan->repaymentSchedule && $loan->repaymentSchedule->count() > 0) {

            // Map the Eloquent collection to an array of specific data points
            $repayments = $loan->repaymentSchedule->map(function ($item) {
                return [
                    'installment_number' => (int) $item->installment_number,
                    'scheduled_amount'   => (float) $item->scheduled_amount,
                    'due_date'           => $item->due_date,
                    'principal_paid'     => (float) $item->principal_paid,
                    'interest_paid'      => (float) $item->interest_paid,
                    'fee_paid'           => (float) $item->fee_paid,
                    'status'             => $item->status,
                ];
            })->toArray();

            // Find the next scheduled repayment
            $nextRepayment = $loan->repaymentSchedule
                ->where('status', 'Scheduled')
                ->sortBy('due_date')
                ->first();
        }

        // 5. Construct the Final Nested Response Structure
        $responseData = [
            'loan' => [
                'id'                         => (int) $loan->id,
                'borrower_id'                => (int) $loan->borrower_id,
                'borrower_name'              => $loan->borrower->name ?? 'Unknown',

                // Placeholder for documents
                'borrower_documents'         => [
                    ['type' => 'Credit Report', 'url' => "/docs/loan-{$loanId}/credit.pdf"],
                    ['type' => 'Income Statement', 'url' => "/docs/loan-{$loanId}/income.pdf"],
                ],

                'status'                     => $loan->status,
                'amount_requested'           => (float) $loan->amount_requested,
                'amount_funded'              => (float) $loan->amount_funded,
                'annual_percentage_rate'     => (float) $loan->annual_percentage_rate,
                'term_months'                => (int) $loan->term_months,
                'risk_rating'                => $loan->risk_rating,
                'purpose'                    => $loan->purpose,
                'funding_deadline'           => $loan->funding_deadline,
            ],

            'investment' => [
                'id'                         => (int) $investment->id,
                'invested_amount'            => (float) $investment->invested_amount,
                'expected_return'            => (float) $investment->expected_return,
                'status'                     => $investment->status,
            ],

            'next_repayment' => $nextRepayment ? [
                'scheduled_amount' => (float) $nextRepayment->scheduled_amount,
                'due_date'         => $nextRepayment->due_date,
            ] : null,

            'repayments' => $repayments,
        ];

        return response()->json($responseData);
    }
}
