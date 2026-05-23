<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Investment extends Model
{
    use HasFactory;

    protected $fillable = [
        'lender_id',
        'loan_id',
        'invested_amount',
        'expected_return',
        'start_date',
        'status',
    ];

    protected $casts = [
        'start_date' => 'date',
        'invested_amount' => 'decimal:2',
        'expected_return' => 'decimal:2',
    ];

    /**
     * Get the loan that was invested in.
     */
    public function loan()
    {
        return $this->belongsTo(Loan::class);
    }

    /**
     * Get the lender who made the investment.
     */
    public function lender()
    {
        return $this->belongsTo(User::class, 'lender_id');
    }
}
