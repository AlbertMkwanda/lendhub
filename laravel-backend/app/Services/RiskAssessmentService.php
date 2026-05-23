<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class RiskAssessmentService
{
    private const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=';

    /**
     * Converts an uploaded file to a base64 string for the API payload.
     *
     * @param UploadedFile $file
     * @return array
     */
    private function fileToInlineData(UploadedFile $file): array
    {
        // Check if the file is readable before reading the contents
        if (!$file->isReadable()) {
            throw new \RuntimeException("Uploaded file is not readable.");
        }

        return [
            'inlineData' => [
                'mimeType' => $file->getMimeType(),
                'data' => base64_encode($file->get()),
            ],
        ];
    }

    /**
     * Assesses the risk rating for a loan application using the Gemini API.
     *
     * @param string $loanPurpose The purpose of the loan.
     * @param UploadedFile $bankStatement The bank statement file.
     * @param array $businessDocuments Array of business document files.
     * @return string|null The calculated risk rating (A, B, C, D) or null on failure.
     */
    public function assessRisk(string $loanPurpose, UploadedFile $bankStatement, array $businessDocuments): ?string
    {
        // 1. Prepare parts for the API payload
        $prompt = "Analyze the provided documents (bank statement and " . count($businessDocuments) . " business documents) for a loan request with the following purpose: '{$loanPurpose}'. Assign a single risk rating based on the financial health and stability suggested by the documents. The rating must be one of the following: 'A' (Lowest Risk), 'B' (Low Risk), 'C' (Moderate Risk), or 'D' (High Risk). Do not include any text outside the JSON structure.";

        // Start with the prompt and bank statement
        $parts = [
            ['text' => $prompt],
        ];

        try {
            $parts[] = $this->fileToInlineData($bankStatement);
            // Add all business documents
            foreach ($businessDocuments as $doc) {
                $parts[] = $this->fileToInlineData($doc);
            }
        } catch (\RuntimeException $e) {
            Log::error('File conversion error in risk assessment: ' . $e->getMessage());
            return null;
        }

        // 2. Define the expected structured JSON response
        $responseSchema = [
            'type' => 'OBJECT',
            'properties' => [
                'risk_rating' => [
                    'type' => 'STRING',
                    'description' => 'The assigned risk rating, must be A, B, C, or D.',
                ],
                'reasoning' => [
                    'type' => 'STRING',
                    'description' => 'A brief, concise justification for the assigned risk rating.'
                ]
            ],
            'required' => ['risk_rating', 'reasoning']
        ];

        $payload = [
            'contents' => [
                ['parts' => $parts]
            ],
            'generationConfig' => [
                'responseMimeType' => "application/json",
                'responseSchema' => $responseSchema,
            ],
            'systemInstruction' => [
                'parts' => [['text' => 'You are a professional financial risk analyst specializing in P2P lending. Your task is to analyze documents and provide a risk rating in the specified JSON format.']]
            ]
        ];

        $apiKey = env('GEMINI_API_KEY'); // Canvas will provide this at runtime

        try {
            // Implement exponential backoff for resilience
            $maxRetries = 3;
            $delay = 1000; // 1 second

            for ($i = 0; $i < $maxRetries; $i++) {
                $response = Http::timeout(120) // Increase timeout for large file payloads
                                ->withBody(json_encode($payload), 'application/json')
                                ->post(self::GEMINI_API_URL . $apiKey);

                if ($response->successful()) {
                    $responseData = $response->json();
                    Log::info('Gemini API Response', ['response' => $responseData]);
                    // Extract the raw JSON string from the candidate part
                    $jsonString = $responseData['candidates'][0]['content']['parts'][0]['text'] ?? null;

                    if ($jsonString) {
                        $parsedJson = json_decode($jsonString, true);

                        // Validate the risk rating format
                        $rating = $parsedJson['risk_rating'] ?? null;
                        if ($rating && in_array(strtoupper($rating), ['A', 'B', 'C', 'D'])) {
                            return strtoupper($rating);
                        }
                        Log::error('Gemini API returned invalid JSON structure or rating.', ['response' => $responseData]);
                        return null;
                    }
                }

                // If unsuccessful or invalid response, wait and retry (exponential backoff)
                if ($i < $maxRetries - 1) {
                    usleep($delay * 1000); // Wait in milliseconds
                    $delay *= 2;
                }
            }

            Log::error('Gemini API request failed after all retries.', ['status' => $response->status(), 'response' => $response->body()]);
            return null; // Return null if all attempts fail

        } catch (\Exception $e) {
            Log::error('Risk Assessment API Call Exception: ' . $e->getMessage());
            return null;
        }
    }
}
