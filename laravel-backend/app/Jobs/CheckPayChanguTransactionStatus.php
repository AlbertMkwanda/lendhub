<?php

namespace App\Jobs;

use App\Models\Transaction;
use App\Models\User;
use App\Models\Loan; // 🔑 Added Loan Model
use App\Models\Investment; // 🔑 Added Investment Model
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class CheckPayChanguTransactionStatus implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    protected $transaction;

    public function __construct(Transaction $transaction)
    {
        $this->transaction = $transaction;
    }

    /**
     * Helper method to finalize the loan investment and update the DB records.
     * Logic is duplicated from TransactionController to ensure the Job is self-contained.
     *
     * @param Transaction $transaction
     * @param Loan $loan
     * @param User $lender
     * @param float $amount
     * @return void
     */
    protected function finalizeLoanInvestment(Transaction $transaction, Loan $loan, User $lender, float $amount)
    {
        // 1. Update Loan amount_funded
        $loan->amount_funded += $amount;

        // Check if fully funded and update status
        if ($loan->amount_funded >= $loan->amount_requested) {
            $loan->status = 'funded';
        }
        $loan->save();

        // 2. Create Investment Record
        Investment::create([
            'lender_id' => $lender->id,
            'loan_id' => $loan->id,
            'invested_amount' => $amount,
            // Simplified calculation: total simple interest expected over the term
            'expected_return' => ($loan->annual_percentage_rate / 100) * $amount * ($loan->term_months / 12),
            'start_date' => now()->toDateString(),
            'status' => 'active',//It is activated when the loan is now active
        ]);

        // 3. Update Transaction to successful (ensure final state)
        $transaction->update([
            'status' => 'success',
            'is_successful' => true,
            'transaction_date' => now(),
        ]);

        Log::info("Job: Investment finalization complete for transaction {$transaction->reference_id}.");
    }

    /**
     * Execute the job.
     * This job is responsible for checking the final status of a PayChangu transaction
     * and applying the necessary database updates, including finalization of Loan Investments.
     *
     * @return void
     */
    public function handle()
    {
        Log::info("Job: Transaction status check started for transaction ID {$this->transaction->id}.");
        $transaction = $this->transaction;
        $apiKey = env('PAYCHANGU_API_KEY');

        if ($transaction->status !== 'processing') {
            Log::info("Job skipped. Transaction {$transaction->reference_id} is already {$transaction->status}.");
            return;
        }

        if (!$apiKey) {
            Log::error("PayChangu API key missing for status check job.");
            $this->fail(new \Exception('PayChangu API Key not configured.'));
            return;
        }

        $internalReference = $transaction->reference_id;
        $chargeId = $transaction->external_transaction_id;
        $paymentMethod = $transaction->details['payment_method'] ?? null;
        $payChanguData = [];

        // 1. Determine verification URL based on payment method
        if ($paymentMethod === 'MobileMoney' && $chargeId) {
            // MM verification: GET to https://api.paychangu.com/mobile-money/payments/{chargeId}/verify
            $statusCheckUrl = "https://api.paychangu.com/mobile-money/payments/{$chargeId}/verify";
        } elseif ($paymentMethod === 'card' && $chargeId) {
            // Card verification: GET to https://api.paychangu.com/charge-card/verify/{charge_id}
            $statusCheckUrl = "https://api.paychangu.com/charge-card/verify/{$chargeId}";
        } else {
            Log::error("Job: Cannot determine PayChangu verification URL.", ['ref' => $internalReference, 'method' => $paymentMethod, 'charge_id' => $chargeId]);
            $this->fail(new \Exception('Missing payment details for status check.'));
            return;
        }

        try {
            // 2. Poll PayChangu API for final status
            $response = Http::withHeaders([
                'Authorization' => 'Bearer ' . $apiKey,
            ])->get($statusCheckUrl);

            if ($response->failed()) {
                Log::error("Job: PayChangu API check failed for {$internalReference}. Re-queuing.", ['response' => $response->body()]);
                $this->release(600); // Re-queue in 10 minutes (exponential backoff preferred in real life)
                return;
            }

            $responseBody = $response->json();

            // Normalize status from PayChangu response (It's often nested under 'data')
            $payChanguStatus = strtolower($responseBody['data']['status'] ?? 'failed');
            $payChanguData = $responseBody['data'] ?? []; // Full response data

            $newStatus = null;
            $isSuccessful = false;

            if (in_array($payChanguStatus, ['success', 'successful', 'paid'])) {
                $newStatus = 'success';
                $isSuccessful = true;
            } elseif (in_array($payChanguStatus, ['failed', 'error', 'cancelled', 'timeout'])) {
                $newStatus = 'failed';
                $isSuccessful = false;
            } else {
                // Status is still pending/unknown. Re-queue the job.
                Log::warning("Job: Transaction {$internalReference} still pending/unknown status: {$payChanguStatus}. Re-queuing.", ['details' => $payChanguData]);
                $this->release(600); // Re-queue in 10 minutes to try again
                return;
            }

            // Status is final ('success' or 'failed'). Start DB transaction for finalization.
            DB::beginTransaction();

            $user = $transaction->user; // Get the user (lender)
            $amount = (float)$transaction->amount;
            $transactionType = $transaction->type; // 'Investment' or 'Withdrawal'

            // --- 3. Investment Finalization Logic (SUCCESS) ---
            if ($transactionType === 'Deposit' && $newStatus === 'success') {
                $loan = Loan::find($transaction->loan_id);

                if (!$loan) {
                    Log::error("Job: Investment SUCCESS but Loan {$transaction->loan_id} not found.", ['ref' => $internalReference]);
                    DB::rollBack();
                    $this->fail(new \Exception('Associated loan not found during finalization.'));
                    return;
                }

                // Call the helper method to finalize the loan funding and create the investment record
                $this->finalizeLoanInvestment($transaction, $loan, $user, $amount);

            }
            // --- 4. Handle FAILURE or other Transaction types ---

            if ($newStatus === 'failed') {
                // Withdrawal FAILED: Reverse the previously deducted balance (if applicable)
                if ($transactionType === 'Withdrawal' && $transaction->status === 'processing') {
                    // Reversal logic for a failed withdrawal
                    $user->account_balance = $user->account_balance + $amount;
                    $user->save();
                    Log::warning("Job: Withdrawal FAILED. Balance reversed.", ['ref' => $transaction->reference_id, 'amount_reversed' => $amount]);
                }
            }


            // 5. Final update of the transaction record
            $transaction->update([
                'status' => $newStatus,
                'is_successful' => $isSuccessful,
                'transaction_date' => now(),
                'external_transaction_id' => $payChanguData['reference'] ?? $transaction->external_transaction_id,
                'details' => array_merge($transaction->details ?? [], [
                    'external_authorization' => $payChanguData['authorization'] ?? null,
                    'job_polled' => true,
                ]),
            ]);

            DB::commit();

        } catch (\Exception $e) {
            DB::rollBack();
            Log::error("Critical DB Exception during job finalization for {$transaction->reference_id}: " . $e->getMessage());
            // Fail the job after logging the critical error
            $this->fail($e);
        }
    }
}
