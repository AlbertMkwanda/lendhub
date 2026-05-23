<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use App\Models\User;
use App\Models\Transaction;
use App\Models\Loan; // 🔑 Added Loan Model
use App\Models\Investment; // 🔑 Added Investment Model
use App\Jobs\CheckPayChanguTransactionStatus;
use Illuminate\Support\Facades\Cache;


class TransactionController extends Controller
{
      /**
     * Cache key for mobile money providers.
     */
    protected const MOBILE_MONEY_CACHE_KEY = 'mobile_money_providers';

    /**
     * Cache key for bank list.
     */
    protected const BANKS_CACHE_KEY = 'bank_list';

    /**
     * Duration for which the data should be cached (in seconds). 24 hours.
     */
    protected const CACHE_DURATION = 86400; 
  
    /**
     * Get a list of supported Mobile Money providers/operators from the PayChangu API.
     * * @return \Illuminate\Http\JsonResponse
     */
    public function getMobileMoneyProviders()
    {
        // This method remains to fetch Mobile Money operators
        $payChanguUrl = 'https://api.paychangu.com/mobile-money/';
        $cachedProviders = Cache::get(self::MOBILE_MONEY_CACHE_KEY);
        if ($cachedProviders) {
            // Log::debug("Mobile Money Providers served from cache.");
            return response()->json([
                'success' => true,
                'data' => $cachedProviders
            ]);
        }
        try {
            $response = Http::get($payChanguUrl);

            if ($response->failed()) {
                \Log::error("PayChangu Mobile Operators API failed.", ['response' => $response->body()]);

                return response()->json([
                    'success' => false,
                    'message' => 'Could not fetch mobile operators from the payment gateway.',
                    'error_code' => $response->status()
                ], 503); // Service Unavailable
            }

            $operators = $response->json();
            Cache::put(self::MOBILE_MONEY_CACHE_KEY, $operators, self::CACHE_DURATION);
            return response()->json([
                'success' => true,
                'data' => $operators
            ]);

        } catch (\Exception $e) {
            \Log::error("Exception occurred while fetching PayChangu operators: " . $e->getMessage());

            return response()->json([
                'success' => false,
                'message' => 'An internal error occurred while connecting to the payment service.'
            ], 500);
        }
    }

    /**
     * Get a list of supported Banks for bank withdrawals from the PayChangu API.
     * Uses API Key from environment variables for authentication.
     * @return \Illuminate\Http\JsonResponse
     */
    public function getBanks()
    {
        // Fetch the API Key securely from the .env file
        $apiKey = env('PAYCHANGU_API_KEY');
        $payChanguBankUrl = 'https://api.paychangu.com/direct-charge/payouts/supported-banks?currency=MWK';
        // Check cache first
        $cachedBanks = Cache::get(self::BANKS_CACHE_KEY);
        if ($cachedBanks) {
            // Log::debug("Bank List served from cache.");
            return response()->json([
                'success' => true,
                'data' => $cachedBanks
            ]);
        }
        // Security Check: Ensure the API key is available
        if (!$apiKey) {
            \Log::error("PAYCHANGU_API_KEY environment variable is not set.");
            return response()->json([
                'success' => false,
                'message' => 'Server configuration error: Payment API key missing.'
            ], 500);
        }

        try {
            $timeout=60;
            // Make the external GET request. The API key is sent in the Authorization header.
            $response = Http::withHeaders([
                'Authorization' => 'Bearer ' . $apiKey,
                'Accept' => 'application/json',
            ]
            )
            ->timeout($timeout)
            ->get($payChanguBankUrl);

            // Check if the external request failed (e.g., 4xx or 5xx status code)
            if ($response->failed()) {
                \Log::error("PayChangu Supported Banks API failed.", [
                    'status' => $response->status(),
                    'response_body' => $response->body()
                ]);

                return response()->json([
                    'success' => false,
                    'message' => 'Could not fetch supported banks from the payment gateway.',
                    'error_code' => $response->status()
                ], 503); // Service Unavailable
            }

            // Return the list of banks
            $banks = $response->json();
            Cache::put(self::BANKS_CACHE_KEY, $banks, self::CACHE_DURATION);
            return response()->json([
                'success' => true,
                'data' => $banks
            ]);

        } catch (\Exception $e) {
            // Handle connection or other unexpected exceptions
            \Log::error("Exception occurred while fetching PayChangu supported banks: " . $e->getMessage());

            return response()->json([
                'success' => false,
                'message' => 'An internal error occurred while connecting to the payment service.'
            ], 500);
        }
    }

    /**
     * Get the available account balance for the authenticated user
     * from the dedicated 'account_balance' column.
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function getAvailableBalance(Request $request)
    {
        // Ensure the user is authenticated
        if (!Auth::check()) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $userId = Auth::id();

        $user = User::find($userId);

        if (!$user) {
            return response()->json(['message' => 'User not found.'], 404);
        }

        // Retrieve the balance from the 'account_balance' column
        $balance = (float) $user->account_balance ?? 0.00;

        return response()->json([
            'success' => true,
            'account_balance' => $balance,
            'message' => 'Available balance retrieved successfully.'
        ]);
    }

    /**
     * Fetches the user's available balance from the 'account_balance' column.
     * @param int $userId
     * @return float
     */
    private function calculateUserBalance(int $userId): float
    {
        // Fetch the user instance
        $user = User::find($userId);

        if (!$user) {
            \Log::error("Attempted to calculate balance for non-existent user ID: {$userId}");
            return 0.00;
        }

        // Retrieves balance from the dedicated 'account_balance' column, as requested.
        return (float) $user->account_balance;
    }

    /**
     * MODIFIED: Initiates external withdrawal, debits the balance immediately,
     * and marks the transaction as SUCCESS if the initiation API call succeeds.
     * This skips waiting for the webhook/job.
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function processWithdrawal(Request $request)
    {
        // --- 1. Validation ---
        $validatedData = $request->validate([
            'amount' => 'required|numeric|min:100',
            'user_id' => 'required|exists:users,id',
            'transaction_type' => 'required|in:bank_withdrawal,mobile_money',
            'withdrawal_details' => 'required|array',
        ]);

        $withdrawalSubtype = $validatedData['transaction_type'];
        $details = $validatedData['withdrawal_details'];
        $amount = $validatedData['amount'];
        $userId = $validatedData['user_id'];

        $withdrawalAmount = -$amount;
        $internalReference = 'WDRW-' . time() . '-' . $userId . '-' . Str::random(6);
        $transaction = null; // Initialize to track transaction object

        // --- Conditional Validation and PayChangu Payload Definition ---
        if ($withdrawalSubtype === 'bank_withdrawal') {
            $request->validate([
                'withdrawal_details.bankUuid' => 'required|uuid',
                'withdrawal_details.accountNumber' => 'required|string|min:5',
                'withdrawal_details.accountHolderName' => 'required|string',
                'withdrawal_details.email' => 'required|email',
            ]);
            $payChanguType = 'bank';
            // PayChangu Destination details...
        } elseif ($withdrawalSubtype === 'mobile_money') {
            $request->validate([
                'withdrawal_details.mobileNumber' => 'required|string|regex:/^0\d{8,9}$/',
                'withdrawal_details.operatorRefId' => 'required|uuid',
                'withdrawal_details.email' => 'required|email',
            ]);
            $payChanguType = 'mobile';
            // PayChangu Destination details...
        } else {
             return response()->json(['success' => false, 'message' => 'Invalid withdrawal type.'], 400);
        }

        // --- 2. Balance Check and Debit (Funds Reservation) ---
        try {
            DB::beginTransaction();

            // Lock user row (essential for concurrent safety)
            $user = User::lockForUpdate()->find($userId);

            $currentBalance = (float) $user->account_balance;

            if ($currentBalance < $amount) {
                DB::rollBack();
                return response()->json([
                    'success' => false,
                    'message' => 'Insufficient funds. Current balance: ' . number_format($currentBalance, 2)
                ], 400);
            }

            // Debit the user's account balance (Funds Reservation)
            $user->account_balance += $withdrawalAmount; // Subtract the amount
            $user->save();

            // Create a PROCESSING transaction record.
            $transaction = Transaction::create([
                'user_id' => $userId,
                'amount' => $withdrawalAmount, // Negative amount
                'type' => 'Withdrawal',
                'is_successful' => false, // Still processing externally
                'status' => 'processing',
                'reference_id' => $internalReference,
                'details' => array_merge($details, ['subtype' => $withdrawalSubtype]),
            ]);

            DB::commit();

        } catch (\Exception $e) {
            DB::rollBack();
            Log::error("Database error creating internal withdrawal for user {$userId}.", [
                'error' => $e->getMessage(),
            ]);
            return response()->json(['success' => false, 'message' => 'Failed to create internal withdrawal record.'], 500);
        }

        // --- 3. Construct External PayChangu Payload ---
        $payChanguPayload = [];


        if ($payChanguType == "bank") {
            $payChanguPayload = [
                'amount' => $amount,
                'currency' => 'MWK',
                'payout_method' => 'bank_transfer',
                'email' => $details['email'],
                'bank_account_name' => $details['accountHolderName'] ?? $user->name,
                'bank_account_number' => $details['accountNumber'],
                'bank_uuid' => $details['bankUuid'],
                'charge_id' => $internalReference,
            ];
            $payChanguPayoutUrl = 'https://api.paychangu.com/direct-charge/payouts/initialize';
        }
        elseif ($payChanguType == "mobile") {
            $payChanguPayload = [
                'amount' => $amount,
                'email' => $details['email'],
                'mobile' => $details['mobileNumber'],
                'mobile_money_operator_ref_id' => $details['operatorRefId'],
                'charge_id' => $internalReference,
            ];
            $payChanguPayoutUrl = 'https://api.paychangu.com/mobile-money/payouts/initialize';
        }

        // --- 4. Call PayChangu Payout API ---
        $apiKey = env('PAYCHANGU_API_KEY');

        try {
            $response = Http::withHeaders([
                'Authorization' => 'Bearer ' . $apiKey,
                'Accept' => 'application/json',
            ])->timeout(60)->post($payChanguPayoutUrl, $payChanguPayload);

            // --- 5. Handle PayChangu Response (Internal Finalization) ---
            if ($response->successful()) {
                $payChanguData = $response->json();

                // *** START USER REQUEST: Debit Balance & Mark Success Synchronously ***
                try {
                    DB::beginTransaction();

                    // Lock transaction to prevent concurrent status updates
                    $transaction->lockForUpdate();

                    // Update local record to SUCCESS
                    $transaction->update([
                        'external_transaction_id' => $payChanguData['payoutId'] ?? null,
                        'status' => 'success',
                        'is_successful' => true,
                    ]);

                    DB::commit();
                } catch (\Exception $e) {
                    DB::rollBack();
                    // CRITICAL: The API succeeded but we failed to mark it locally. This requires manual audit.
                    Log::critical("Failed to mark withdrawal SUCCESS in DB after API success.", [
                         'ref' => $internalReference,
                         'error' => $e->getMessage()
                    ]);
                    // Proceeding to return success to the user as the funds have been debited and external initiation was successful.
                }

                Log::info("Withdrawal API succeeded. Transaction marked SUCCESS locally.", ['ref' => $internalReference]);

                return response()->json([
                    'success' => true,
                    'message' => 'Withdrawal request successfully initiated and processed.',
                    'reference_id' => $internalReference,
                    'current_balance' => $this->calculateUserBalance($userId),
                ], 200);

            } else {
                // API call failed (4xx, 5xx) - Mark internal record as FAILED and reverse balance.
                $errorBody = $response->json() ?? ['error' => 'No response body'];
                Log::warning("PayChangu Payout API failed. Reversing transaction.", [
                    'status' => $response->status(),
                    'response' => $errorBody,
                ]);

                // *** START REVERSAL LOGIC ***
                try {
                    DB::beginTransaction();

                    // Lock user row and transaction for update
                    $user = User::lockForUpdate()->find($userId);
                    $transaction->lockForUpdate();

                    // Reverse the debit by adding the amount back.
                    $user->account_balance += $amount; // $amount is positive
                    $user->save();

                    // Update local transaction status to 'failed'.
                    $transaction->update([
                        'status' => 'failed',
                        'is_successful' => false,
                        'reference_id' => $internalReference . '-API-FAIL',
                    ]);

                    DB::commit();
                } catch (\Exception $e) {
                    DB::rollBack();
                    // CRITICAL: API failed, but balance reversal failed. This requires manual audit.
                    Log::critical("API failed, but failed to reverse balance.", [
                         'ref' => $internalReference,
                         'error' => $e->getMessage()
                    ]);
                    // Return user error
                    return response()->json([
                        'success' => false,
                        'message' => 'Payment gateway error: Withdrawal failed to be initiated. CRITICAL: Failed to release reserved funds (Requires audit).',
                        'details' => $errorBody,
                        'current_balance' => $this->calculateUserBalance($userId),
                    ], 500);
                }
                // *** END REVERSAL LOGIC ***

                return response()->json([
                    'success' => false,
                    'message' => 'Payment gateway error: Withdrawal failed to be initiated. The reserved amount has been released.',
                    'details' => $errorBody,
                    'current_balance' => $this->calculateUserBalance($userId),
                ], 502);
            }
        } catch (\Exception $e) {
            // Handle network/timeout errors - Reverse balance and mark FAILED.
            Log::error("Network exception during PayChangu payout. Reversing transaction: " . $e->getMessage());

            // *** START REVERSAL LOGIC (for network failure) ***
            try {
                DB::beginTransaction();

                $user = User::lockForUpdate()->find($userId);
                $transaction->lockForUpdate();

                // Reverse the debit by adding the amount back.
                $user->account_balance += $amount;
                $user->save();

                // Update local transaction status to 'failed'.
                $transaction->update([
                    'status' => 'failed',
                    'is_successful' => false,
                    'reference_id' => $internalReference . '-NETWORK-FAIL',
                ]);

                DB::commit();
            } catch (\Exception $dbEx) {
                 DB::rollBack();
                 Log::critical("Network failure, but failed to reverse balance.", [
                     'ref' => $internalReference,
                     'error' => $dbEx->getMessage()
                 ]);
                 return response()->json([
                    'success' => false,
                    'message' => 'A critical network error occurred. CRITICAL: Failed to release reserved funds (Requires audit).',
                    'current_balance' => $this->calculateUserBalance($userId),
                ], 500);
            }
            // *** END REVERSAL LOGIC ***

            return response()->json([
                'success' => false,
                'message' => 'A critical network error occurred. Withdrawal failed to be initiated. The reserved amount has been released.',
                'current_balance' => $this->calculateUserBalance($userId),
            ], 500);
        }
    }


    /**
     * MODIFIED: Handles the initiation of a deposit (e.g., through a payment gateway).
     * It records a 'processing' transaction and dispatches the status check job.
     * The Job/Webhook will handle the final balance CREDIT.
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function depositFunds(Request $request)
    {
        // --- 1. Validation ---
        $validatedData = $request->validate([
            'amount' => 'required|numeric|min:1',
            'user_id' => 'required|exists:users,id',
            // Specify the internal reason/type for the deposit (kept for details)
            'deposit_type' => 'required|in:debt_repayment,investment_funding,system_credit,external_deposit',
            'related_id' => 'nullable|integer', // e.g., loan_id or investment_id
        ]);

        $amount = abs($validatedData['amount']); // Ensure amount is positive
        $userId = $validatedData['user_id'];
        $depositType = $validatedData['deposit_type'];
        $relatedId = $validatedData['related_id'] ?? null;
        $internalReference = 'DEP-' . time() . '-' . $userId . '-' . Str::random(6);
        $transaction = null;

        // --- 2. Record PROCESSING Transaction (No Balance Change Yet) ---
        try {
            DB::beginTransaction();

            // Lock user row
            $user = User::lockForUpdate()->find($userId);

            if (!$user) {
                 DB::rollBack();
                 return response()->json(['success' => false, 'message' => 'User not found.'], 404);
            }

            // SIMULATE EXTERNAL API CALL SUCCESS HERE
            // *** In a real application, you would call a PayChangu Deposit API here. ***
            // *** If that API fails, you roll back and return an error. ***

            // Create PROCESSING Transaction Record
            $transaction = Transaction::create([
                'user_id' => $userId,
                'amount' => $amount, // Positive amount
                'type' => 'Deposit',
                // Assuming loan_id exists on Transaction model and is relevant for debt_repayment
                'loan_id' => ($depositType === 'debt_repayment' ? $relatedId : null),
                'is_successful' => false, // Set to false, as it's not confirmed yet
                'status' => 'processing', // Initial status
                'reference_id' => $internalReference,
                'details' => ['subtype' => $depositType, 'related_id' => $relatedId],
            ]);

            DB::commit();

            // --- 3. Dispatch the Job ---
            // The job will poll the external API for the final status and update the balance/status.
            CheckPayChanguTransactionStatus::dispatch($transaction)->delay(now()->addMinutes(1));


            Log::info("Deposit initiated for user {$userId}. Processing via Job/Webhook.", ['ref' => $internalReference]);

            return response()->json([
                'success' => true,
                'message' => "Deposit of {$amount} initiated. Funds are processing.",
                'reference_id' => $internalReference,
                'current_balance' => $user->account_balance, // Show current balance, not updated balance
            ], 202); // 202 Accepted, as processing is ongoing.

        } catch (\Exception $e) {
            DB::rollBack();
            Log::error("Critical error during deposit initiation for user {$userId}.", [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json(['success' => false, 'message' => 'Failed to initiate deposit due to a server error.'], 500);
        }
    }

    /**
     * Get a paginated list of all withdrawal transactions for the authenticated user.
     * Optionally filters by status (e.g., 'success', 'failed', 'processing').
     *
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function getWithdrawalHistory(Request $request)
    {
        // 1. Authentication Check
        if (!Auth::check()) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $userId = Auth::id();
        $statusFilter = $request->query('status'); // Get optional status query parameter
        $perPage = $request->query('per_page', 10); // Default pagination to 10

        try {
            // 2. Query the Transactions
            $query = Transaction::where('user_id', $userId)
                                 ->where('type', 'Withdrawal')
                                 ->orderBy('created_at', 'desc');

            // 3. Apply Optional Status Filter
            if ($statusFilter) {
                // Ensure the status filter is valid to prevent errors
                $validStatuses = ['success', 'failed', 'processing'];
                $normalizedStatus = strtolower($statusFilter);

                if (in_array($normalizedStatus, $validStatuses)) {
                    $query->where('status', $normalizedStatus);
                } else {
                    return response()->json([
                        'success' => false,
                        'message' => 'Invalid status filter provided. Valid options are: success, failed, processing.'
                    ], 400);
                }
            }

            // 4. Paginate the Results
            $withdrawals = $query->paginate($perPage);

            // 5. Return Response
            return response()->json([
                'success' => true,
                'data' => $withdrawals->items(), // The actual withdrawal records
                'pagination' => [
                    'total' => $withdrawals->total(),
                    'per_page' => $withdrawals->perPage(),
                    'current_page' => $withdrawals->currentPage(),
                    'last_page' => $withdrawals->lastPage(),
                    'next_page_url' => $withdrawals->nextPageUrl(),
                    'prev_page_url' => $withdrawals->previousPageUrl(),
                ]
            ]);

        } catch (\Exception $e) {
            Log::error("Failed to fetch withdrawal history for user {$userId}: " . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'An internal server error occurred while retrieving withdrawal history.'
            ], 500);
        }
    }
    /**
     * Handle the investment of funds into a loan via PayChangu.
     *
     * @param  \Illuminate\Http\Request  $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function investInLoan(Request $request)
    {
        //CARD IS CURRENTLY USING PAYPAL
        // 1. Validation
        $request->validate([
            'loan_id' => 'required|exists:loans,id',
            'amount' => 'required|numeric|min:1',
            'payment_method' => 'required|in:MobileMoney,Card',
            'payment_details' => 'required|array',
            // Mobile Money specific fields
            //'phone_number' => 'required_if:payment_method,MobileMoney|string|min:10|max:15',
            //'operator_code' => 'required_if:payment_method,MobileMoney|string',
            // Card specific fields (simplified for API simulation, a real app would use tokenization)
            //'card_token' => 'required_if:payment_method,Card|string', // Assuming a tokenized card value
        ]);

        $lender = Auth::user();
        $loanId = $request->input('loan_id');
        $investedAmount = $request->input('amount');
        $paymentMethod = $request->input('payment_method');
        $payChanguApiKey = env('PAYCHANGU_API_KEY');

        if (!$payChanguApiKey) {
            Log::error('PayChangu API Key not configured.');
            return response()->json(['message' => 'Payment gateway configuration error.'], 500);
        }

        try {
            // Load the loan
            $loan = Loan::findOrFail($loanId);

            // Calculate remaining amount needed
            $remainingRequired = $loan->amount_requested - $loan->amount_funded;

            // 2. Validate against loan requirement
            if ($investedAmount > $remainingRequired) {
                return response()->json([
                    'message' => 'Investment amount exceeds the remaining required funding.',
                    'remaining_required' => $remainingRequired,
                ], 422);
            }

            if ($loan->status !== 'Pending') {
                return response()->json(['message' => 'Loan is not available for funding.'], 422);
            }

            // Generate unique reference
            $internalReference = 'INV_' . Str::uuid();
            $payChanguResponse = null;
            $chargeId = 'CHRG_' . Str::uuid();
            $status = 'failed'; // Default status

            // --- Database Transaction Start ---
            DB::beginTransaction();

            // 3. Process Payment via PayChangu
            if ($paymentMethod === 'MobileMoney') {
                // --- Mobile Money Payment Initialization ---
                $mmInitUrl = 'https://api.paychangu.com/mobile-money/payments/initialize';
                $payChanguResponse = Http::withHeaders([
                    'Authorization' => 'Bearer ' . $payChanguApiKey,
                    'Content-Type' => 'application/json',
                ])->post($mmInitUrl, [
                    'amount' => $investedAmount,
                    'mobile_money_operator_ref_id' => $request->input('payment_details.operator_ref_id'),
                    'mobile' => $request->input('payment_details.phone_number'),
                    'operator' => $request->input('payment_details.operator_ref_id'),
                    'charge_id' => $chargeId,
                    'email' => $lender->email,
                    'first_name' => $lender->name,
                ]);

                $responseBody = $payChanguResponse->json();

                if ($payChanguResponse->successful() && isset($responseBody['status']) && $responseBody['status'] === 'success') {
                    // Mobile Money is generally async. Mark as processing and schedule a check.
                    $chargeId = $responseBody['data']['charge_id'] ?? null;
                    $status = 'processing';
                    $isSuccessful = false;
                } else {
                    // Initialization failed immediately
                    DB::rollBack();
                    Log::error("PayChangu MM Init Failed for {$internalReference}: " . json_encode($responseBody));
                    return response()->json([
                        'message' => 'Mobile Money payment initialization failed.',
                        'error_details' => $responseBody['message'] ?? 'Unknown error.',
                    ], 400);
                }

            } elseif ($paymentMethod === 'Card') {
                // --- Card Payment & Direct Verification ---
                //Card Payment is currently Unvailable in PayChangu, we will use paypal
                $cardChargeUrl = 'https://api.paychangu.com/charge-card/payments';
                $cardVerifyBaseUrl = 'https://api.paychangu.com/charge-card/verify/';

                $payChanguResponse = Http::withHeaders([
                    'Authorization' => 'Bearer ' . $payChanguApiKey,
                    'Content-Type' => 'application/json',
                ])->post($cardChargeUrl, [
                    'amount' => $investedAmount,
                    'tx_ref' => $internalReference,
                    'card_token' => $request->input('card_token'),
                    'currency' => 'MWK',
                    'email' => $lender->email,
                    'full_name' => $lender->name,
                    'charge_id' => $chargeId,
                ]);

                $chargeBody = $payChanguResponse->json();
                $chargeId = $chargeBody['data']['id'] ?? null;

                if (!$payChanguResponse->successful() || !isset($chargeBody['status']) || $chargeBody['status'] !== 'success') {
                    // Card charge failed immediately
                    DB::rollBack();
                    Log::error("PayChangu Card Charge Failed for {$internalReference}: " . json_encode($chargeBody));
                    return response()->json([
                        'message' => 'Card charge failed.',
                        'error_details' => $chargeBody['message'] ?? 'Unknown error.',
                    ], 400);
                }

                // Attempt immediate verification as requested
                $verifyUrl = $cardVerifyBaseUrl . $chargeId;

                $verifyResponse = Http::withHeaders([
                    'Authorization' => 'Bearer ' . $payChanguApiKey,
                ])->get($verifyUrl);

                $verifyBody = $verifyResponse->json();
                $cardStatus = $verifyBody['data']['status'] ?? 'failed';

                if ($verifyResponse->successful() && $cardStatus === 'success') {
                    $status = 'success';
                    $isSuccessful = true;
                } elseif ($cardStatus === 'pending') {
                    // Card payment is pending, we treat it like MM and schedule a check
                    $status = 'processing';
                    $isSuccessful = false;
                } else {
                    // Card payment verification failed immediately
                    DB::rollBack();
                    Log::error("PayChangu Card Verify Failed for {$internalReference}: " . json_encode($verifyBody));
                    return response()->json([
                        'message' => 'Card payment verification failed.',
                        'error_details' => $verifyBody['message'] ?? 'Payment failed or was unauthorized.',
                    ], 400);
                }
            }


            // 4. Create Transaction Record
            $transaction = Transaction::create([
                'user_id' => $lender->id,
                'loan_id' => $loanId,
                'amount' => $investedAmount,
                'type' => 'Deposit', // Using 'Investment' for clarity (acts as a deposit to the loan)
                'status' => $status,
                'transaction_date' => $status === 'success' ? now() : null,
                'is_successful' => $isSuccessful,
                'reference_id' => $internalReference,
                'external_transaction_id' => $chargeId,
                'details' => [
                    'payment_method' => $paymentMethod,
                    'charge_id' => $chargeId,
                ],
            ]);


            // 5. Finalize if successful (Card direct success)
            Log::info("Investment transaction {$internalReference} created with status {$status}.");
            if ($status == 'success') {
                $this->finalizeLoanInvestment($transaction, $loan, $lender, $investedAmount);
                $message = 'Investment processed successfully and funding applied.';
                $httpStatus = 200;

            } else {
                // 6. If processing (MM or Card pending), dispatch job
                // Job will be responsible for the verification polling and finalization.
                // Dispatches a job to check the status in 5 minutes.
                CheckPayChanguTransactionStatus::dispatch($transaction)->delay(now()->addSeconds(5));
                //log to say a job has been dispatched
                Log::info("Dispatched CheckPayChanguTransactionStatus job for investment transaction {$internalReference}.");

                $message = 'Payment initiated successfully. Please complete the transaction on your device (if applicable). We are confirming the status.';
                $httpStatus = 202; // Accepted
            }

            DB::commit();

            return response()->json([
                'message' => $message,
                'status' => $status,
                'reference_id' => $internalReference,
            ], $httpStatus);

        } catch (\Exception $e) {
            DB::rollBack();
            Log::error("Critical Exception in investInLoan for loan {$loanId}: " . $e->getMessage());
            return response()->json(['message' => 'An internal server error occurred during the investment process.', 'error' => $e->getMessage()], 500);
        }
    }

    /**
     * Helper method to finalize the loan investment and update the DB records.
     * This logic is used by the controller (for immediate success) and the Job (for delayed success).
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
            Log::info("Loan {$loan->id} fully funded.", ['amount_funded' => $loan->amount_funded]);
        }
        $loan->save();

        // 2. Create Investment Record
        Investment::create([
            'lender_id' => $lender->id,
            'loan_id' => $loan->id,
            'invested_amount' => $amount,
            // Simplified calculation: total simple interest expected over the term (APR/100 * amount * term/12)
            'expected_return' => ($loan->annual_percentage_rate / 100) * $amount * ($loan->term_months / 12),
            'start_date' => now()->toDateString(),
            'status' => 'active',
        ]);

        // 3. Update Transaction to successful (ensure final state)
        $transaction->update([
            'status' => 'success',
            'is_successful' => true,
            'transaction_date' => now(),
        ]);

        Log::info("Investment finalization complete for transaction {$transaction->reference_id}.");
    }

    /**
     * Universal Webhook handler for PayChangu or other payment gateways.
     * ... (The existing method content) ...
     */
    public function universalWebhook(Request $request)
    {
        // Check for reference ID in the request body
        $payload = $request->all();
        $internalReference = $payload['tx_ref'] ?? $payload['reference'] ?? null;
        $eventType = $payload['event_type'] ?? 'unknown';

        if (!$internalReference) {
            Log::warning("Universal Webhook received without internal reference ID.", ['payload' => $payload]);
            return response()->json(['message' => 'Missing reference ID.'], 400);
        }

        // Find the transaction using the internal reference ID
        $transaction = Transaction::where('reference_id', $internalReference)->first();

        if (!$transaction) {
            Log::warning("Universal Webhook: Transaction not found for reference ID.", ['ref' => $internalReference]);
            return response()->json(['message' => 'Transaction not found.'], 404);
        }

        // PayChangu specific status mapping
        $externalStatus = strtolower($payload['status'] ?? 'unknown');

        // Determine final status
        if (in_array($externalStatus, ['success', 'successful', 'paid'])) {
            $newStatus = 'success';
            $isSuccessful = true;
        } elseif (in_array($externalStatus, ['failed', 'error', 'cancelled'])) {
            $newStatus = 'failed';
            $isSuccessful = false;
        } else {
            // Ignore other statuses like 'pending' for webhook, let the job handle time-based verification
            return response()->json(['message' => 'Webhook status ignored for now.'], 200);
        }

        // If transaction is already in a final state, skip processing
        if (in_array($transaction->status, ['success', 'failed'])) {
            Log::info("Webhook skipped. Transaction {$internalReference} is already {$transaction->status}.", ['status' => $newStatus]);
            return response()->json(['message' => 'Transaction already finalized.'], 200);
        }

        try {
            DB::beginTransaction();
            $user = $transaction->user; // The user (lender/borrower)
            $amount = (float)$transaction->amount;
            $transactionType = $transaction->type;
            $loan = $transaction->loan; // Nullable

            // --- Business Logic for Finalization ---

            if ($newStatus === 'success') {
                if ($transactionType === 'Investment' && $loan) {
                    // Investment success: Use the helper to finalize the loan funding and create investment record
                    $this->finalizeLoanInvestment($transaction, $loan, $user, $amount);
                }
                // Add other Deposit/Repayment logic here if needed

                // For a general successful deposit (not linked to a loan), credit the user balance
                if ($transactionType === 'Deposit') {
                    $user->account_balance += $amount;
                    $user->save();
                    Log::info("Webhook: Deposit SUCCESS finalized. Balance credited.", ['ref' => $internalReference, 'amount' => $amount]);
                }

            } elseif ($newStatus === 'failed') {
                // Handle reversal for a failed Withdrawal if it was pre-deducted
                if ($transactionType === 'Withdrawal' && $transaction->status === 'processing') {
                    // Reverse the previously deducted balance
                    $user->account_balance += $amount;
                    $user->save();
                    Log::warning("External Withdrawal FAILED. Balance reversed.", ['ref' => $internalReference, 'amount' => $amount]);
                }
            }

            // Update Transaction Record
            $transaction->update([
                'status' => $newStatus,
                'is_successful' => $isSuccessful,
                // Update external ID/reference based on payload
                'external_transaction_id' => $payload['reference'] ?? $transaction->external_transaction_id,
                'transaction_date' => now(),
                // Store authorization details if available
                'details' => array_merge($transaction->details ?? [], [
                    'external_authorization' => $payload['authorization'] ?? null,
                    'webhook_event_type' => $eventType,
                ]),
            ]);

            DB::commit();

            return response()->json(['message' => 'Universal Webhook processed successfully.'], 200);

        } catch (\Exception $e) {
            DB::rollBack();
            Log::error("Critical DB Exception during universal webhook processing.", [
                'error' => $e->getMessage(),
                'ref' => $internalReference,
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json(['message' => 'Internal server error.'], 500);
        }
    }
}
