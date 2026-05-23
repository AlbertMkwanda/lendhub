<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RepaymentSchedule extends Model
{
    // By default, Laravel assumes the table name is the plural form of the model name.
    // If your table is named 'repayment_schedule' (singular), you must specify it:
    protected $table = 'repayment_schedule';

    // The primary key is 'id' by default.

    protected $fillable = [
        'loan_id',
        'installment_number',
        'scheduled_amount',
        'due_date',
        'principal_paid',
        'interest_paid',
        'fee_paid',
        'status',
        'payment_date',
    ];

    protected $casts = [
        'due_date' => 'datetime',
        'payment_date' => 'datetime',
        'scheduled_amount' => 'decimal:2',
        // Add other decimal columns if needed
    ];

    // Define the inverse relationship back to the Loan
    public function loan(): BelongsTo
    {
        return $this->belongsTo(Loan::class);
    }
}
