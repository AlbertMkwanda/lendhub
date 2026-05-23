<?php

namespace App\Http\Controllers;

use App\Http\Resources\LoanResource;
use App\Models\User;
use App\Models\Loan;
use App\Models\KycDocument;
use App\Models\RepaymentSchedule;
use App\Services\RiskAssessmentService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Validation\ValidationException;

class LoanController extends Controller
{
    private RiskAssessmentService $riskService;

    public function __construct(RiskAssessmentService $riskService)
    {
        $this->riskService = $riskService;
    }
    //Check Guarantor For Guarantor
    public function checkGuarantor(Request $request)
    {
        $request->validate([
            'guarantor_email' => 'required|email',
        ]);

        $guarantorEmail = $request->input('guarantor_email');
        // Search for user by email or phone number
        $guarantor = User::where('email', $guarantorEmail)->first();

        if ($guarantor) {
            return response()->json([
                'exists' => true,
                'guarantor_id' => $guarantor->id,
                'guarantor_name' => $guarantor->name,
            ]);
        } else {
            return response()->json([
                'exists' => false,
                'message' => 'No user found with the provided email.',
            ], 404);
        }
    }
     /**
     * Helper method to store a single file and create a KycDocument record.
     *
     * @param int $userId The ID of the user uploading the document.
     * @param int $loanId The ID of the loan the document is attached to.
     * @param \Illuminate\Http\UploadedFile $file The uploaded file object.
     * @param string $documentType The constant type (e.g., 'BANK_STATEMENT').
     * @return KycDocument
     */
    protected function storeDocument(int $userId, int $loanId, \Illuminate\Http\UploadedFile $file, string $documentType): KycDocument
    {
        // Define storage path: loans/{loanId}/
        $path = 'loans/' . $loanId;

        // Store the file (Laravel automatically generates a unique name)
        $storagePath = Storage::putFile($path, $file);

        // Calculate file hash (SHA-256) for integrity checking
        $fileHash = hash_file('sha256', $file->getRealPath());

        return KycDocument::create([
            'user_id' => $userId,
            'loan_id' => $loanId,
            'document_type' => $documentType,
            'storage_path' => $storagePath,
            'file_name' => $file->getClientOriginalName(),
            'mime_type' => $file->getClientMimeType(),
            'file_hash' => $fileHash,
            'verification_status' => 'Pending', // Default status for new loan docs
            'expires_at' => null, // Not applicable for POE/statements
        ]);
    }
    public function apply(Request $request)
    {
        // return response()->json($request->all());
        Log::info($request->all());
        $borrower = Auth::user();
        if(isset($_FILE['bank_statement_file'])){

            Log::info('Bank Statement File Uploaded: ' . $_FILES['bank_statement_file']['name']);
        } else {
            Log::info('No Bank Statement File Uploaded');
        }
        // 1. Validation
        try {
            $validatedData = $request->validate([
                'amount_requested' => 'required|numeric|min:100|max:1000000',
                'term_months' => 'required|integer|in:3,6,12,18,24,36,48',
                'purpose' => 'required|string|max:255',
                // Optional guarantor, must exist if provided
                'guarantor_user_id' => 'nullable|exists:users,id|not_in:' . $borrower->id,
                // Files are required and must be actual files (mimes for multimodal models)
                'bank_statement_file' => 'required|file|mimes:pdf,jpg,jpeg,png|max:5000', // Max 5MB
                // This validation handles the repeated formData.append('business_documents', file)
                'business_documents' => 'required|array|min:1|max:5',
                'business_documents.*' => 'file|mimes:pdf,jpg,jpeg,png|max:5000',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'message' => 'Validation Failed',
                'errors' => $e->errors()
            ], 422);
        }

        // 2. Retrieve Files (Laravel automatically handles multiple appended fields as an array)
        $bankStatementFile = $request->file('bank_statement_file');

        // Ensure only valid UploadedFile objects are in the array
        $businessDocuments = array_filter($request->file('business_documents'), function ($file) {
            return $file && $file->isValid();
        });

        // 3. Risk Assessment using Gemini API
        $riskRating = $this->riskService->assessRisk(
            $validatedData['purpose'],
            $bankStatementFile,
            $businessDocuments
        );

        if (is_null($riskRating)) {
            Log::error('Risk Assessment Failed for user: ' . $borrower->id);
            return response()->json([
                'message' => 'Could not complete risk assessment. Please check file formats and try again later.'
            ], 503);
        }

        // 4. Database Transaction: Create Loan and Store Documents
        try {
            DB::beginTransaction();

            // Set Funding Deadline to 7 days from now
            $fundingDeadline = now()->addDays(7);
            $guarantorRequired = !empty($validatedData['guarantor_user_id']);

            $loan = Loan::create([
                'borrower_id' => $borrower->id,
                'amount_requested' => $validatedData['amount_requested'],
                'amount_funded' => 0.00,
                'annual_percentage_rate' => 15.00, // Placeholder
                'term_months' => $validatedData['term_months'],
                'risk_rating' => $riskRating,
                'purpose' => $validatedData['purpose'],
                'status' => 'Pending',
                'funding_deadline' => $fundingDeadline,
                'guarantor_id' => $validatedData['guarantor_user_id'] ?? null,
                'guarantor_required' => $guarantorRequired,
            ]);

            // 5. Store Documents linked to the new Loan ID
            $this->storeDocument($borrower->id, $loan->id, $bankStatementFile, 'BANK_STATEMENT');

            // Store all business documents
            foreach ($businessDocuments as $doc) {
                $this->storeDocument($borrower->id, $loan->id, $doc, 'BUSINESS_DOCUMENT');
            }

            DB::commit();

            return response()->json([
                'message' => 'Loan application submitted successfully. Current risk rating: ' . $riskRating,
                'loan_id' => $loan->id,
                'risk_rating' => $riskRating,
                'status' => $loan->status,
            ], 201);

        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Loan Application DB Error for user ' . $borrower->id . ': ' . $e->getMessage());
            return response()->json([
                'message' => 'An internal error occurred while saving the application.',
            ], 500);
        }
    }
    /**
     * Retrieve the detailed information for a specific loan that is ready to be funded (disbursed).
     * This endpoint is typically used by an administrator or internal system.
     *
     * @param  int  $id  The ID of the Loan.
     * @return \Illuminate\Http\JsonResponse
     */
    /**
     * Retrieve the detailed information for a specific loan.
     * Access to investments and documents is restricted based on user role and ownership.
     *
     * @param  int  $id  The ID of the Loan.
     * @return \Illuminate\Http\JsonResponse
     */
    public function showLoan($id)
    {
        $currentUser = Auth::user();

        try {
            // Eager load necessary relationships
            $loan = Loan::with(['borrower', 'investments', 'kycDocuments'])
                        ->findOrFail($id);

        } catch (ModelNotFoundException $e) {
            return response()->json([
                'message' => 'Loan not found.'
            ], 404);
        }

        // --- ACCESS CONTROL FLAGS ---
        // Requires the isAdmin() method added to your User model
        $isAdmin = $currentUser && $currentUser->isAdmin(); 
        $isBorrower = $currentUser && $currentUser->id === $loan->borrower_id;
        
        // Check if the current user is an investor in this specific loan
        $isLender = $currentUser && $loan->investments->contains('lender_id', $currentUser->id);
        
        // Authorization to see Borrower Name/ID (Updated to include $isLender)
        $seesBorrowerDetails = $isAdmin || $isBorrower || $isLender; 
        
        // Authorization to see sensitive documents (Remains Admin or Borrower only)
        $seesKycDocuments = $isAdmin || $isBorrower; 
        
        // -----------------------------

        // Calculate total invested amount
        $totalInvested = $loan->investments->sum('invested_amount');

        // Define the base loan data
        $responseData = [
            'loan' => [
                'id'                         => (int) $loan->id,
                // Borrower details are now shown if the user is a Lender
                'borrower_id'                => $seesBorrowerDetails ? (int) $loan->borrower_id : null,
                'borrower_name'              => $seesBorrowerDetails ? ($loan->borrower->name ?? 'Unknown Borrower') : 'Anonymous Borrower', 
                
                'status'                     => $loan->status,
                'amount_requested'           => (float) $loan->amount_requested,
                'amount_funded'              => (float) $loan->amount_funded,
                'total_invested_calculated'  => (float) $totalInvested,
                'annual_percentage_rate'     => (float) $loan->annual_percentage_rate,
                'term_months'                => (int) $loan->term_months,
                'risk_rating'                => $loan->risk_rating,
                'purpose'                    => $loan->purpose,
                'description'                => $loan->description,
                'funding_deadline'           => $loan->funding_deadline,
            ],
        ];

        // --- CONDITIONAL DATA: INVESTMENTS (Only for Admin/Lender) ---
        // Both Admin and Lender need to see investment data.
        if ($isAdmin || $isLender) {
            
            $investmentsToShow = $isAdmin 
                                ? $loan->investments // Admin sees all investments
                                : $loan->investments->where('lender_id', $currentUser->id); // Lender only sees their own
            
            $responseData['investments_for_disbursement'] = $investmentsToShow->map(function ($investment) use ($isAdmin, $isLender) {
                return [
                    'id'              => (int) $investment->id,
                    // Lender ID is shown to the Admin and the Lender who made the investment
                    'lender_id'       => (int) $investment->lender_id, 
                    'invested_amount' => (float) $investment->invested_amount,
                    'status'          => $investment->status,
                ];
            })->values()->toArray(); 
            
            // Add a summary for the LENDER'S view
            if ($isLender && !$isAdmin) {
                $responseData['lender_investment_summary'] = [
                    'your_investment_total' => (float) $investmentsToShow->sum('invested_amount'),
                    'your_investment_count' => $investmentsToShow->count(),
                ];
            }
        }

        // --- CONDITIONAL DATA: KYC DOCUMENTS (Only for Admin/Borrower) ---
        // Lenders are explicitly excluded from this block.
        if ($seesKycDocuments) {
            $kycDocuments = $loan->kycDocuments;
            $responseData['loan']['documents'] = $kycDocuments->map(function ($doc) {
                return [
                    'title'               => $doc->document_type,
                    'url'                 => Storage::url($doc->storage_path),
                    'verification_status' => $doc->verification_status,
                ];
            })->toArray();
        }

        // --- CONDITIONAL DATA: REPAYMENT SCHEDULE ---
        if ($loan->status !== 'Funding') {
            
            $repaymentSchedule = $loan->repaymentSchedule()
                                    ->orderBy('installment_number')
                                    ->get();

            $responseData['loan']['repayment_schedule'] = $repaymentSchedule->map(function ($item) {
                return [
                    'installment_number' => (int) $item->installment_number,
                    'due_date'           => $item->due_date->format('Y-m-d'),
                    'scheduled_amount'   => (float) $item->scheduled_amount,
                    'principal_paid'     => (float) $item->principal_paid,
                    'interest_paid'      => (float) $item->interest_paid,
                    'fee_paid'           => (float) $item->fee_paid,
                    'status'             => $item->status,
                    'payment_date'       => $item->payment_date ? $item->payment_date->format('Y-m-d H:i:s') : null,
                ];
            })->toArray();
        }

        return response()->json(['data' => $responseData]);
    }
}
