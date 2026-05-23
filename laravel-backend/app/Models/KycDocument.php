<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use App\Models\User;
use App\Models\Loan;
use App\Models\KycDataPoint;

class KycDocument extends Model
{
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     */
    protected $fillable = [
        'user_id',
        'loan_id',
        'document_type',
        'storage_path',
        'file_name',
        'mime_type',
        'file_hash',
        'verification_status',
        'rejection_reason',
        'expires_at',
    ];

    /**
     * The attributes that should be cast.
     */
    protected $casts = [
        'expires_at' => 'date',
    ];

    // --- RELATIONSHIPS ---

    /**
     * Get the user who uploaded the document.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get the optional loan application this document is tied to.
     */
    public function loan(): BelongsTo
    {
        // Assuming your Loan model is named 'Loan'
        return $this->belongsTo(Loan::class);
    }

    /**
     * Get the verified data points sourced from this document.
     */
    public function dataPoints(): HasMany
    {
        return $this->hasMany(KycDataPoint::class, 'source_document_id');
    }

}
