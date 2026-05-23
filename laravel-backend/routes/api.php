<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\PostController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\PortfolioController;
use App\Http\Controllers\InvestmentController;
use App\Http\Controllers\Api\TransactionController;
use App\Http\Controllers\MarketController;
use App\Http\Controllers\LoanController;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
|
| Here is where you can register API routes for your application. These
| routes are loaded by the RouteServiceProvider within a group which
| is assigned the "api" middleware group. Enjoy building your API!
|
*/

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::get('/posts', [PostController::class, 'index']);
Route::post('/webhooks/paychangu/payment', [TransactionController::class, 'handleUniversalWebhook']);

//AUTHENTICATED ROUTES
Route::middleware('auth:sanctum')->group(function () {

    // User data route
    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    // 🔑 Dashboard Data Route
    Route::get('/user/dashboard', [DashboardController::class, 'getHomeData']);

    Route::get('/lender/portfolio', [PortfolioController::class, 'getPortfolio']);
    Route::get('/borrower/portfolio', [PortfolioController::class, 'getPortfolio']);

    Route::get('/investment/{id}', [InvestmentController::class, 'show']);

    Route::get('/loans/{id}', [LoanController::class, 'showLoan']);
    Route::post('/loans/apply', [LoanController::class, 'apply']);
    Route::post('/guarantor/check', [LoanController::class, 'checkGuarantor']);
    Route::post('kyc/submit', [AuthController::class, 'submitKycDocuments']);
    Route::get('kyc/status', [AuthController::class, 'getKycDetails']);
    Route::prefix('transactions')->group(function () {
        // API base URL: http://mydomain.com/api/transactions
        Route::post('/withdrawal', [TransactionController::class, 'processWithdrawal']);
        Route::get('/mobile-money/providers', [TransactionController::class, 'getMobileMoneyProviders']);
        Route::get('/banks', [TransactionController::class, 'getBanks']);
        Route::post('/invest', [TransactionController::class, 'investInLoan']);
        Route::get('/withdrawal/history', [TransactionController::class, 'getWithdrawalHistory']);
    });
    Route::prefix('market')->group(function () {
        // API base URL: http://mydomain.com/api/market/loans/open
        Route::get('loans/open', [MarketController::class, 'getOpenLoans']);
    });

    // 🔑 Logout Route
    Route::post('/logout', [AuthController::class, 'logout']);


});
