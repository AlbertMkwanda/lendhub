<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KycProfile extends Model
{
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     */
    protected $fillable = [
        'user_id',
        'overall_status',
        'verification_level',
        'last_review_date',
        'admin_reviewer_id',
        'rejection_reason',
        'aml_screening_status',
        'is_kyc_locked',
    ];

    /**
     * The attributes that should be cast.
     */
    protected $casts = [
        'last_review_date' => 'datetime',
        'is_kyc_locked' => 'boolean',
    ];

    // --- RELATIONSHIPS ---

    /**
     * Get the user that owns the KYC profile.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get the admin user who last reviewed this profile.
     */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'admin_reviewer_id');
    }
}
