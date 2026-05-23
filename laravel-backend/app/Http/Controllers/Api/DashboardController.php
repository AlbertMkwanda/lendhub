<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
// Import the Service Classes
use App\Services\LenderDashboardService;
use App\Services\BorrowerDashboardService;

class DashboardController extends Controller
{
    // 1. Define properties for the Service Classes
    protected $lenderService;
    protected $borrowerService;

    // 2. Use Dependency Injection to inject the services
    public function __construct(LenderDashboardService $lenderService, BorrowerDashboardService $borrowerService)
    {
        // Apply Sanctum middleware if not already in your routes/api.php file
        $this->middleware('auth:sanctum');
        $this->lenderService = $lenderService;
        $this->borrowerService = $borrowerService;
    }

    public function getHomeData(Request $request)
    {
        $user = Auth::user();
        $profileType = strtolower($user->profile_type);

        // Initialize empty arrays
        $summary = [];
        $loanPortfolio = []; // Added to structure for both user types
        $opportunities = [];
        $recentActivities = [];

        // ----------------------------------------------------------------------
        // 1. LENDER (INVESTOR) DASHBOARD LOGIC - NOW USING SERVICE
        // ----------------------------------------------------------------------
        if ($profileType === 'lender') {

            // 🔑 All logic is now delegated to the Lender Service
            $summary          = $this->lenderService->getSummaryMetrics($user);
            $loanPortfolio    = $this->lenderService->getInvestmentPortfolio($user);
            $recentActivities = $this->lenderService->getRecentActivities($user);
            $opportunities    = $this->getPendingOpportunities();

        }

        // ----------------------------------------------------------------------
        // 2. BORROWER DASHBOARD LOGIC - NOW USING SERVICE (Includes Repayment History)
        // ----------------------------------------------------------------------
        elseif ($profileType === 'borrower') {

            // 🔑 All logic is now delegated to the Borrower Service
            $summary          = $this->borrowerService->getSummaryMetrics($user);
            $loanPortfolio    = $this->borrowerService->getLoanPortfolio($user);

            // 🔑 REPAYMENT HISTORY: The service method fetches the data, and it's
            // assigned to the 'recentActivities' key for the frontend to consume
            $recentActivities = $this->borrowerService->getRepaymentHistory($user);

            // Borrowers typically don't have investment opportunities
            $opportunities = [];
        }

        // ----------------------------------------------------------------------
        // 3. RETURN CONSOLIDATED RESPONSE
        // ----------------------------------------------------------------------
        return response()->json([
            'status' => 'success',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'profile_type' => $user->profile_type,
            ],
            'summary' => $summary,
            'loanPortfolio' => $loanPortfolio, // Added to the final response structure
            'recentActivities' => $recentActivities,
            'opportunities' => $opportunities,
        ], 200);
    }

    // 🔑 KEPT: This logic is simple data retrieval and transformation that
    // applies to all potential lenders, so it can remain a private method
    // or be moved to the LenderService if preferred.
    private function getPendingOpportunities()
    {
        // ... (implementation of getPendingOpportunities remains unchanged)
        // Note: The original code relied on un-imported Models (Loan, etc.) but
        // in the final file, you would need to re-add those USE statements if
        // this method remains in the controller. For now, leaving the logic as is:

        $rawOpportunities = \App\Models\Loan::query() // Using FQCN for quick fix
                            ->select(['id', 'amount_requested', 'amount_funded', 'annual_percentage_rate', 'risk_rating', 'purpose'])
                            ->where('status', 'Pending')
                            ->whereRaw('amount_funded < amount_requested')
                            ->orderByDesc('created_at')
                            ->limit(3)
                            ->get();

        $map = [
            'A' => ['color' => '#00796B', 'icon' => 'star'],
            'B' => ['color' => '#1976D2', 'icon' => 'bar-chart'],
            'C' => ['color' => '#E91E63', 'icon' => 'warning'],
        ];

        return $rawOpportunities->map(function ($loan) use ($map) {
            $needed = $loan->amount_requested - $loan->amount_funded;
            $style = $map[$loan->risk_rating] ?? ['color' => '#555555', 'icon' => 'help-circle'];

            return [
                'id' => $loan->id,
                'title' => "Loan: $".number_format($needed, 2)." needed",
                'subtitle' => "{$loan->annual_percentage_rate}% APR, Risk {$loan->risk_rating}",
                'icon' => $style['icon'],
                'color' => $style['color'],
                'risk_rating' => $loan->risk_rating,
            ];
        });
    }
}
