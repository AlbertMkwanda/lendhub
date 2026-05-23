<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\KycDocument;
use App\Models\KycProfile; // <-- Added
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use App\Jobs\KycScreeningJob;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
//str
use Illuminate\Support\Str;

class AuthController extends Controller
{
    /**
     * Handle user registration.
     */
    public function register(Request $request)
    {
        try {
            // 1. Validation Logic
            $validatedData = $request->validate([
                'name' => 'required|string|max:255',
                // Added a nullable rule to email for flexibility in registration
                'phone_number' => 'required|string|unique:users|min:9',
                'password' => 'required|string|min:8|confirmed',
                'email' => 'nullable|email|unique:users|max:255',
                'profile_type' => 'required|in:Borrower,Lender,Admin',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $e->errors(),
            ], 422);
        }

        // 2. User Creation Logic
        $user = User::create([
            'name' => $validatedData['name'],
            'phone_number' => $validatedData['phone_number'],
            'email' => $validatedData['email'] ?? null,
            'profile_type' => $validatedData['profile_type'],
            'password' => Hash::make($validatedData['password']),
        ]);

        // 3. Response Logic (201 Created)
        return response()->json([
            'message' => 'Registration successful. Please log in.',
            'user' => [
                'id' => $user->id,
                'phone' => $user->phone,
                'email'=>$user->email,
                'profile_type' => $user->profile_type,
            ]
        ], 201);
    }

    // -----------------------------------------------------------
    // 🔑 EDITED LOGIN METHOD 🔑
    // -----------------------------------------------------------

    /**
     * Handle user login (authentication and token generation).
     */
    public function login(Request $request)
    {
        // 1. Validate the incoming request data
        try {
            $request->validate([
                // The single field that can be email or phone
                'identifier' => 'required|string',
                'password' => 'required|string',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $e->errors(),
            ], 422);
        }

        $identifier = $request->input('identifier');
        $password = $request->input('password');

        // 2. Determine the authentication field (email or phone)
        // Check if the identifier looks like an email
        $loginField = filter_var($identifier, FILTER_VALIDATE_EMAIL) ? 'email' : 'phone_number';

        // 3. Attempt to authenticate the user
        $credentials = [
            $loginField => $identifier,
            'password' => $password,
        ];

        // Auth::attempt attempts to log the user in
        if (! Auth::attempt($credentials)) {
            // Authentication failed
            return response()->json([
                'message' => 'Invalid credentials. Please check your email/phone and password.'
            ], 401);
        }

        // 4. Authentication successful: Get the authenticated user
        // 🔑 Load the kycProfile relationship to get the status
        $user = Auth::user()->load('kycProfile');

        // 5. Determine the KYC status to send to the frontend
        $kycStatus = $user->kycProfile
            ? $user->kycProfile->overall_status // Use the status from the KycProfile model
            : 'unfilled'; // Default status if no KycProfile exists yet

        // 6. Generate a new Sanctum token
        $token = $user->createToken('auth_token')->plainTextToken;

        // 7. Return the success response with the token and user data
        return response()->json([
            'message' => 'Login successful',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone_number,
                'profile_type' => $user->profile_type,
                // 🚀 NEW: Include the KYC status
                'kyc_status' => $kycStatus,
            ],
            'token' => $token,
            'token_type' => 'Bearer',
        ], 200);
    }
    /**
     * Handle user logout (token revocation).
     */
    public function logout(Request $request)
    {
        // Delete the current access token being used
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Successfully logged out.'], 200);
    }

    /**
     * Handles the initial submission of KYC documents and user data.
     * This saves documents with 'Pending' status, updates the KycProfile to 'Pending Review',
     * and dispatches the KycScreeningJob for asynchronous processing.
     */
    public function submitKycDocuments(Request $request)
    {
        Log::info('KYC Submission Initiated');
       // Log::info($request->all());
        // 1. Validation for Files and Data
        // IMPORTANT: The front-end MUST send actual files, not local URIs.
        try {
            $validatedData = $request->validate([
                'fullName' => 'required|string|max:255',
                'dob' => 'required|date',
                'district' => 'required|string',
                'addressLine1' => 'required|string',
                'postalCode' => 'nullable|string',
                'idDocument' => 'required|file|mimes:jpeg,png,pdf|max:5120',
                'proofOfAddress' => 'required|file|mimes:pdf|max:5120',
                'selfie' => 'nullable|file|mimes:jpeg,png|max:5120',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'message' => 'KYC submission failed. Please ensure all required files and data are present.',
                'errors' => $e->errors(),
            ], 422);
        }

        $user = $request->user();

        // 2. Set Profile Status to Pending Review immediately
        $kycProfile = KycProfile::firstOrNew(['user_id' => $user->id]);
        $kycProfile->overall_status = 'Pending Review';
        $kycProfile->verification_level = 'Level 1';
        $kycProfile->save();

        // 3. Document Processing Function (Saves file and DB record)
        $processDocument = function (string $key, string $type) use ($user, $validatedData): KycDocument {
            $file = $validatedData[$key];
            $fileName = $file->getClientOriginalName();
            $fileHash = hash_file('sha256', $file->getRealPath());

            // Store file securely (non-guessable path)
            $storagePath = Storage::putFileAs(
                "kyc/{$user->id}/" . $type,
                $file,
                Str::random(40) . '.' . $file->extension(),
                'public'
            );

            // Create the KycDocument record with initial 'Pending' status
            return KycDocument::create([
                'user_id' => $user->id,
                'document_type' => strtoupper(Str::snake($key)),
                'storage_path' => $storagePath,
                'file_name' => $fileName,
                'mime_type' => $file->getClientMimeType(),
                'file_hash' => $fileHash,
                'verification_status' => 'Pending', // Initial status
            ]);
        };

        // 4. Save Documents and Records
        $idDocument = $processDocument('idDocument', 'identity');
        $proofOfAddress = $processDocument('proofOfAddress', 'address');
        $selfieDocument = $request->hasFile('selfie') ? $processDocument('selfie', 'liveness') : null;

        // Collect all essential text data to be passed to the job for comparison/saving
        $textDataForJob = $request->only(['fullName', 'dob', 'district', 'addressLine1', 'postalCode']);


        // 5. DISPATCH ASYNCHRONOUS SCREENING JOB
        KycScreeningJob::dispatch(
            $user,
            $idDocument,
            $proofOfAddress,
            $selfieDocument,
            $textDataForJob
        );

        return response()->json([
            'message' => 'KYC documents submitted and processing has started. Your profile status is Pending Review.',
            'profile_status' => $kycProfile->overall_status,
        ], 202); // 202 Accepted, indicating async processing
    }
    /**
     * Get the complete KYC verification status and details for the authenticated user.
     *
     * This method fetches the overall status from the KycProfile and the detailed
     * status for each uploaded document. This is intended for the frontend
     * Verification Status page.
     *
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function getKycDetails(Request $request)
    {
        // 1. Ensure the user is authenticated
        $user = Auth::user();
        // Since this route will be protected by middleware, this check is mostly defensive
        if (!$user) {
            return response()->json(['message' => 'Unauthorized.'], 401);
        }

        // Load the KycProfile and all associated KycDocuments
        $user->load(['kycProfile', 'kycDocuments']);

        $profile = $user->kycProfile;

        // 2. If no KYC profile exists, return a default 'unverified' status
        if (!$profile) {
            return response()->json([
                'overall_status' => 'Unverified',
                'verification_level' => 'Level 0',
                'rejection_reason' => null,
                'is_kyc_locked' => false,
                'documents' => []
            ]);
        }

        // 3. Format Document details
        $documentDetails = $user->kycDocuments->map(function (KycDocument $document) {
            return [
                'id' => $document->id,
                'document_type' => $document->document_type,
                'status' => $document->verification_status,
                'rejection_reason' => $document->rejection_reason,
                'file_name' => $document->file_name,
                'uploaded_at' => $document->created_at->toDateTimeString(),
            ];
        })->values(); // Use values() to ensure it's a JSON array, not an object with keys

        // 4. Construct the final response structure using the KycProfile data
        $response = [
            'overall_status' => $profile->overall_status,
            'verification_level' => $profile->verification_level,
            'rejection_reason' => $profile->rejection_reason,
            'is_kyc_locked' => $profile->is_kyc_locked,
            'last_review_date' => $profile->last_review_date?->toDateTimeString(),
            'aml_screening_status' => $profile->aml_screening_status,
            'documents' => $documentDetails,
        ];

        return response()->json($response);
    }
}
