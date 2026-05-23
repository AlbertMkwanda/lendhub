<?php

namespace App\Models;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Model;
use App\Models\User;
use App\Models\Investment;
use App\Models\RepaymentSchedule;
use App\Models\Transaction; // 🔑 Added Transaction Model import
use App\Models\KycDocument;

class Loan extends Model
{
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     */
    protected $fillable = [
        'borrower_id',
        'amount_requested',
        'amount_funded',
        'annual_percentage_rate',
        'term_months',
        'risk_rating',
        'purpose',
        'status',
        'funding_deadline',
        'guarantor_id',
        'guarantor_required',
    ];

    /**
     * The attributes that should be cast.
     */
    protected $casts = [
        'funding_deadline' => 'datetime',
        'amount_requested' => 'decimal:2',
        'amount_funded' => 'decimal:2',
        'annual_percentage_rate' => 'decimal:2',
    ];

    // --- RELATIONSHIPS ---

    /**
     * Get the borrower who requested the loan.
     */
    public function borrower()
    {
        return $this->belongsTo(User::class, 'borrower_id');
    }

    /**
     * Get the investments made in this loan.
     */
    public function investments()
    {
        return $this->hasMany(Investment::class);
    }

    /**
     * Get the transactions related to this loan (repayments).
     */
    public function transactions()
    {
        return $this->hasMany(Transaction::class);
    }

    /**
     * 🔑 FIX: This method name matches the string 'repaymentSchedule' used in LoanController.
     * Get the full repayment schedule for the loan.
     */
    public function repaymentSchedule(): HasMany // 🔑 Renamed/Added to match the controller call
    {
        // Assuming the foreign key 'loan_id' is correct (which it is for the 'repayment_schedule' table)
        return $this->hasMany(RepaymentSchedule::class);
    }

    /**
     * Get the next scheduled repayment (currently unused by the controller, but kept for future use).
     */
    public function nextRepayment(): HasOne
    {
        return $this->hasOne(RepaymentSchedule::class)
                    ->where('status', 'Scheduled')
                    ->oldest('due_date');
    }
    public function kycDocuments(): HasMany
    {
        // Uses the KycDocument model
        return $this->hasMany(KycDocument::class, 'loan_id');
    }
}
