<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Transaction extends Model
{
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     * Added 'details' to store method-specific data (card/mobile money info).
     * This field should be a JSON column in the database migration.
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'user_id',
        'loan_id',
        'amount',
        'type',
        'transaction_date',
        'is_successful',
        'reference_id',
        'status',
        'details',
        'external_transaction_id', // <-- ADDED
    ];

    /**
     * The attributes that should be cast.
     * Added 'details' casting to 'array'.
     *
     * @var array<string, string>
     */
    protected $casts = [
        'transaction_date' => 'datetime',
        'amount' => 'decimal:2',
        'is_successful' => 'boolean',
        'details' => 'array', // <-- ADDED: Automatically serializes/deserializes JSON
    ];

    /**
     * Get the user associated with the transaction (recipient or sender).
     */
    public function user()
    {
        // Assuming User model exists
        return $this->belongsTo(User::class);
    }

    /**
     * Get the optional loan associated with the transaction (for repayments).
     */
    public function loan()
    {
        // Assuming Loan model exists
        return $this->belongsTo(Loan::class);
    }
}
