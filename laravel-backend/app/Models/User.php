<?php


namespace App\Models;

use App\Models\Investment;
use App\Models\Transaction;
use App\Models\Loan;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne; // Added for kycProfile
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    // --- NEW: Define Role Constants ---
    public const PROFILE_TYPE_ADMIN = 'admin';
    public const PROFILE_TYPE_LENDER = 'lender';
    public const PROFILE_TYPE_BORROWER = 'borrower';

    /**
     * The attributes that are mass assignable.
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'phone_number',
        'profile_type',
        'account_balance',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var array<int, string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * The attributes that should be cast.
     *
     * @var array<string, string>
     */
    protected $casts = [
        'email_verified_at' => 'datetime',
    ];

    public function investments(): HasMany
    {
        return $this->hasMany(Investment::class, 'lender_id');
    }

    // Must exist for $user->transactions()->sum()
    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class, 'user_id');
    }

    public function loans(): HasMany
    {
        return $this->hasMany(Loan::class, 'borrower_id');
    }

    public function kycProfile(): HasOne // Use HasOne for the 1:1 relationship
    {
        return $this->hasOne(KycProfile::class);
    }
    public function isAdmin(): bool
    {
        return $this->profile_type === self::PROFILE_TYPE_ADMIN;
    }
    /**
     * Get all KYC documents uploaded by the user.
     */
    public function kycDocuments(): HasMany
    {
        return $this->hasMany(KycDocument::class);
    }

    /**
     * Get all verified KYC data points for the user.
     */
    public function kycDataPoints(): HasMany
    {
        return $this->hasMany(KycDataPoint::class);
    }
    public function guaranteedLoans(): HasMany // <--- NEW RELATIONSHIP
    {
        return $this->hasMany(Loan::class, 'guarantor_id');
    }
}
