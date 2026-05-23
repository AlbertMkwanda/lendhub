<?php

namespace App\Http\Controllers;

use App\Models\Loan;
use App\Http\Resources\LoanResource;
use Illuminate\Http\Request;

class MarketController extends Controller
{
    /**
     * Get a list of all loans currently open for investment.
     *
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\Resources\Json\AnonymousResourceCollection
     */
    public function getOpenLoans(Request $request)
    {
        $query = Loan::where('status', 'Pending')
                 ->orderBy('funding_deadline', 'asc');

        // 1. Filter by Risk Rating (already had this)
        if ($request->has('risk_rating')) {
            $query->where('risk_rating', $request->input('risk_rating'));
        }

        // 2. Add Search Filter (NEW)
        if ($request->filled('search')) {
            $searchTerm = '%' . $request->input('search') . '%';

            // Search across relevant columns like 'purpose' and 'risk_rating'
            $query->where(function ($q) use ($searchTerm) {
                $q->where('purpose', 'LIKE', $searchTerm)
                ->orWhere('risk_rating', 'LIKE', $searchTerm);
                // You can add more columns here if needed
            });
        }

        $loans = $query->paginate(15);

        return LoanResource::collection($loans);
    }
}
