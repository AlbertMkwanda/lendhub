<?php

namespace App\Jobs;

use App\Models\User;
use App\Models\KycDocument;
use App\Models\KycProfile;
use App\Models\KycDataPoint;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Http;
use Carbon\Carbon; // <--- ADDED: For robust date parsing and formatting


class KycScreeningJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    /**
     * The user instance.
     */
    public User $user;

    /**
     * The uploaded ID document record.
     */
    public KycDocument $idDocument;

    /**
     * The uploaded Proof of Address document record.
     */
    public KycDocument $proofOfAddress;

    /**
     * The uploaded Selfie document record (for liveness).
     */
    public ?KycDocument $selfieDocument;

    /**
     * The text data submitted by the user.
     */
    public array $textData;

    /**
     * Removed: Guzzle client instance for API calls.
     * protected Client $client;
     */

    /**
     * Verification status flags.
     */
    protected bool $idVerified = false;
    protected bool $addressVerified = false;
    protected bool $livenessPassed = false;
    protected string $rejectionReason = '';


    /**
     * Create a new job instance.
     *
     * @return void
     */
    public function __construct(
        User $user,
        KycDocument $idDocument,
        KycDocument $proofOfAddress,
        ?KycDocument $selfieDocument,
        array $textData
    ) {
        $this->user = $user;
        $this->idDocument = $idDocument;
        $this->proofOfAddress = $proofOfAddress;
        $this->selfieDocument = $selfieDocument;
        $this->textData = $textData;
    }

    /**
     * Execute the job.
     *
     * @return void
     */
    public function handle()
    {
        Log::info("Starting KYC Screening Job for User ID: {$this->user->id}");

        // Removed Guzzle client initialization since we now use the Http facade
        // $this->client = new Client([...]);

        try {
            // 1. Liveness Check (Selfie vs. ID document)
            if ($this->selfieDocument) {
                $this->performLivenessCheck();
            } else {
                // If selfie is optional and not provided, we pass liveness
                $this->livenessPassed = true;
            }

            // 2. ID Document Verification and Data Extraction
            $extractedData = $this->performIdDocumentVerification();

            // 3. Proof of Address Verification
            $this->performProofOfAddressVerification();

            // 4. Finalize KYC Profile and Documents
            $this->finalizeKycStatus($extractedData);

        } catch (\Exception $e) {
            Log::error("KYC Screening Failed for User ID {$this->user->id}: " . $e->getMessage());
            $this->fail($e);
        }
    }

    // --- CORE API METHOD ---

    /**
     * Makes a robust, reusable call to the Gemini API using the Laravel Http Facade with retries.
     */
    protected function geminiApiCall(string $prompt, array $imageParts, array $responseSchema)
    {
        $apiKey = env('GEMINI_API_KEY');
        if (empty($apiKey)) {
            throw new \Exception('GEMINI_API_KEY is not set in the environment.');
        }

        $contents = array_merge($imageParts, [['text' => $prompt]]);

        $payload = [
            'contents' => [['parts' => $contents]],
            'generationConfig' => [
                'responseMimeType' => 'application/json',
                'responseSchema' => $responseSchema,
            ],
        ];

        $baseUrl = 'https://generativelanguage.googleapis.com/v1beta/';
        $endpoint = "models/gemini-2.5-flash-preview-09-2025:generateContent?key={$apiKey}";

        try {
            // Use Http::retry for automatic exponential backoff on connection failures
            $response = Http::timeout(120) // Set a generous timeout for file uploads
                             ->retry(3, 1000) // Retry 3 times, waiting 1s, 2s, 4s between attempts
                             ->withBody(json_encode($payload), 'application/json')
                             // Note: In production, consider removing ->withoutVerifying() if 'verify' => false was used in Guzzle
                             ->post($baseUrl . $endpoint);

            if ($response->failed()) {
                $status = $response->status();
                Log::error("Gemini API call failed with status {$status}.", ['response_body' => $response->body()]);
                throw new \Exception("Gemini API call failed with status {$status}.");
            }

            $result = $response->json();

            $jsonText = $result['candidates'][0]['content']['parts'][0]['text'] ?? null;

            if ($jsonText) {
                return json_decode($jsonText, true);
            }

            throw new \Exception('Gemini API returned no structured content or the response format was unexpected.');

        } catch (\Exception $e) {
            // Re-throw the exception with a more helpful message for the job failure log
            throw new \Exception("Gemini API call failed (likely network/connection issue after retries): " . $e->getMessage());
        }
    }

    // --- HELPER METHODS ---

    /**
     * Converts a KycDocument file to a Base64 string for the API.
     * Accesses the file directly using the default disk which maps to storage/app/.
     */
    protected function getFileBase64(KycDocument $document): array
    {
        $storagePath = $document->storage_path;

        // Log the path we are attempting to read.
        // Example: 'kyc/1/identity/eM5yqNAcZlzg4Yzti9J5fpT5xrbiK8WLgk5V55oF.jpg'
        Log::info("Attempting to read file from storage path: {$storagePath}");

        // Use the default Storage disk (which typically maps to storage/app/).
        // This is correct since your file is located in storage/app/kyc/...
        if (!Storage::exists($storagePath)) {
            $expectedAbsolutePath = storage_path('app/' . $storagePath);

            Log::error("KYC Job File Error: File not found or readable.");
            Log::error("Original DB Path: {$storagePath}");
            Log::error("Expected Absolute Path: {$expectedAbsolutePath}");

            throw new \Exception("File not found at path: {$storagePath}. Expected location: {$expectedAbsolutePath}");
        }

        // Retrieve the file contents
        $fileContents = Storage::get($storagePath);

        if ($fileContents === false) {
            // This usually indicates a permission issue if Storage::exists passed.
            Log::error("KYC Job File Error: Failed to read content from path: {$storagePath}. Check file permissions.");
            throw new \Exception("Failed to read file content. Check worker file permissions.");
        }

        return [
            'inlineData' => [
                'mimeType' => $document->mime_type,
                'data' => base64_encode($fileContents),
            ]
        ];
    }

    /**
     * Attempts to standardize a user-submitted date string into YYYY-MM-DD format.
     * This handles common formats (e.g., d/m/Y, m/d/Y, Y-m-d).
     * * @param string $dateString The date string from the user.
     * @return string The standardized date string or the original if parsing fails.
     */
    private function standardizeDateFormat(string $dateString): string
    {
        try {
            // Attempt to parse the date. Carbon is very flexible.
            $carbonDate = Carbon::parse($dateString);

            // Return in a standardized ISO format (YYYY-MM-DD)
            return $carbonDate->format('Y-m-d');

        } catch (\Exception $e) {
            Log::warning("Could not standardize date format for input: '{$dateString}'. Using original string.", ['exception' => $e->getMessage()]);
            // If parsing fails, return the original string.
            return $dateString;
        }
    }


    // --- VERIFICATION LOGIC METHODS (performIdDocumentVerification is now correct) ---

    protected function performLivenessCheck(): void
    {
        Log::info("Performing Liveness Check for User ID: {$this->user->id}");

        $idImagePart = $this->getFileBase64($this->idDocument);
        $selfieImagePart = $this->getFileBase64($this->selfieDocument);

        $prompt = "Compare the face in the selfie image to the face in the ID document. Determine if they are the same person and if the selfie appears to be a genuine, non-spoofed photograph. Return a JSON object.";

        $parts = [$idImagePart, $selfieImagePart];

        $schema = [
            'type' => 'OBJECT',
            'properties' => [
                'is_valid' => ['type' => 'BOOLEAN', 'description' => 'True if face match is strong and selfie is genuine.'],
                'rejection_reason' => ['type' => 'STRING', 'description' => 'Detailed reason for failure, e.g., "No match" or "Spoof attempt detected."']
            ],
        ];

        $result = $this->geminiApiCall($prompt, $parts, $schema);

        $this->livenessPassed = $result['is_valid'] ?? false;

        if (!$this->livenessPassed) {
            $this->rejectionReason .= "Liveness Check Failed: " . ($result['rejection_reason'] ?? 'Unknown reason.') . "\n";
            $this->selfieDocument->verification_status = 'Rejected';
            $this->selfieDocument->rejection_reason = $result['rejection_reason'] ?? 'Liveness check failed.';
            $this->selfieDocument->save();
        } else {
             $this->selfieDocument->verification_status = 'Verified';
             $this->selfieDocument->save();
        }
    }

    protected function performIdDocumentVerification(): array
    {
        Log::info("Performing ID Document Verification for User ID: {$this->user->id}");

        $idImagePart = $this->getFileBase64($this->idDocument);

        // Retrieve the user-submitted ID number (default to N/A if missing)
        $userIdNumber = $this->textData['idNumber'] ?? 'N/A (Missing from user submission)';

        // Standardize DOB before using it in the prompt
        $standardizedDob = $this->standardizeDateFormat($this->textData['dob']);
        Log::info("User DOB standardized from '{$this->textData['dob']}' to '{$standardizedDob}'.");


        // Prompt: Now relies on the schema to enforce the extraction format
        $prompt = "Analyze the government ID document. Check if the document is authentic (not a forgery or screenshot). Extract the full legal name, date of birth, and ID number. Finally, check if the extracted data (Name, Date of Birth in YYYY-MM-DD format, and ID Number) matches the user-provided data (Name: '{$this->textData['fullName']}', Date of Birth: '{$standardizedDob}', ID Number: '{$userIdNumber}'). Return a JSON object.";
        // Note: The prompt now explicitly mentions the YYYY-MM-DD format.


        $schema = [
            'type' => 'OBJECT',
            'properties' => [
                'is_genuine' => ['type' => 'BOOLEAN', 'description' => 'True if the document is authentic and readable.'],
                'rejection_reason' => ['type' => 'STRING', 'description' => 'Reason for forgery/unauthenticity or mismatch.'],
                'extracted_data' => [
                    'type' => 'OBJECT',
                    'properties' => [
                        'FULL_LEGAL_NAME' => ['type' => 'STRING'],
                        // --- FIX APPLIED HERE: Enforce the standardized format ---
                        'DATE_OF_BIRTH' => [
                            'type' => 'STRING',
                            'description' => 'The date of birth extracted from the ID, formatted strictly as YYYY-MM-DD (e.g., 1990-12-31).'
                        ],
                        // --------------------------------------------------------
                        'ID_NUMBER' => ['type' => 'STRING']
                    ]
                ],
                // Description updated to reflect the new ID number check
                'data_match_status' => ['type' => 'BOOLEAN', 'description' => 'True if extracted data (Name, DOB, ID Number) matches user input.'],
            ],
        ];

        $result = $this->geminiApiCall($prompt, [$idImagePart], $schema);
        $this->idVerified = ($result['is_genuine'] ?? false) && ($result['data_match_status'] ?? false);

        if (!$this->idVerified) {
            $reason = $result['rejection_reason'] ?? 'ID verification failed (document or data mismatch).';
            $this->rejectionReason .= "ID Verification Failed: {$reason}\n";
            $this->idDocument->verification_status = 'Rejected';
            $this->idDocument->rejection_reason = $reason;
            $this->idDocument->save();
            return [];
        }

        $this->idDocument->verification_status = 'Verified';
        $this->idDocument->save();
        return $result['extracted_data'] ?? [];
    }

    protected function performProofOfAddressVerification(): void
    {
        // This is a placeholder for address verification logic, which you need to implement.
        // For now, setting it to verified if the document exists.
        if ($this->proofOfAddress) {
            $this->addressVerified = true;
            $this->proofOfAddress->verification_status = 'Verified';
            $this->proofOfAddress->save();
        } else {
            $this->addressVerified = false;
        }
    }

    // --- FINALIZATION (Updating saveDataPoints to include new text fields) ---

    protected function finalizeKycStatus(array $extractedData): void
    {
        $kycProfile = $this->user->kycProfile()->firstOrNew(['user_id' => $this->user->id]);

        // Final Status Determination
        if ($this->idVerified && $this->addressVerified && $this->livenessPassed) {
            $kycProfile->overall_status = 'Verified';
            $kycProfile->verification_level = 'Level 2'; // Full verification achieved
            $kycProfile->rejection_reason = null;
            $kycProfile->is_kyc_locked = false;

            // Save Verified Data Points (PII)
            $this->saveDataPoints($extractedData);

        } else {
            $kycProfile->overall_status = 'Rejected';
            $kycProfile->verification_level = 'Level 1'; // Stay at Level 1 or reset to 0
            $kycProfile->rejection_reason = trim($this->rejectionReason) ?: 'One or more verification steps failed.';
            $kycProfile->is_kyc_locked = true;
        }

        $kycProfile->last_review_date = now();
        $kycProfile->save();

        Log::info("KYC Screening Finalized for User ID: {$this->user->id}. Status: {$kycProfile->overall_status}");
    }

    protected function saveDataPoints(array $data): void
    {
        $documentId = $this->idDocument->id;
        $userId = $this->user->id;

        // Loop through data extracted from the ID document (Name, DOB, ID Number)
        foreach ($data as $key => $value) {
            // updateOrCreate prevents duplicates by matching the user_id and data_key
            KycDataPoint::updateOrCreate(
                ['user_id' => $userId, 'data_key' => $key],
                [
                    'source_document_id' => $documentId,
                    'data_value' => $value,
                    'verification_status' => 'Verified',
                    'verification_date' => now(),
                ]
            );
        }

        // Address data points are also saved using updateOrCreate, ensuring no duplicates.
        // The address verification relies on the Proof of Address document.
        KycDataPoint::updateOrCreate(
            ['user_id' => $userId, 'data_key' => 'ADDRESS_LINE_1'],
            [
                'data_value' => $this->textData['addressLine1'],
                'verification_status' => 'Verified',
                'source_document_id' => $this->proofOfAddress->id,
                'verification_date' => now()
            ]
        );
        KycDataPoint::updateOrCreate(
            ['user_id' => $userId, 'data_key' => 'DISTRICT'],
            [
                'data_value' => $this->textData['district'],
                'verification_status' => 'Verified',
                'source_document_id' => $this->proofOfAddress->id,
                'verification_date' => now()
            ]
        );

        // --- ADDED: Save New Text Data Points ---
        // Save the remaining user-provided text data
        $extraDataKeys = [
            'userType', 'fullName', 'dob', 'idNumber', 'postalCode',
            'businessName', 'registrationNumber', 'directorFullName'
        ];

        // Ensure these values are saved even if they weren't verified against a document
        foreach ($extraDataKeys as $key) {
            if (isset($this->textData[$key])) {
                // Use a generic status for data that wasn't part of a formal document verification
                $status = ($key == 'fullName' || $key == 'dob' || $key == 'idNumber') ? 'Verified' : 'Pending Review';

                KycDataPoint::updateOrCreate(
                    ['user_id' => $userId, 'data_key' => strtoupper($key)],
                    [
                        'data_value' => $this->textData[$key],
                        'verification_status' => $status,
                        'source_document_id' => null, // No single source document for these, except if already verified above
                        'verification_date' => now()
                    ]
                );
            }
        }
        // --- END ADDED ---

        Log::info("Verified and new KYC data points saved for User ID: {$this->user->id}");
    }
}
