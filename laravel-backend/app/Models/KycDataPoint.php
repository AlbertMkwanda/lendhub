<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KycDataPoint extends Model
{
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     */
    protected $fillable = [
        'user_id',
        'source_document_id',
        'data_key',
        'data_value',
        'verification_status',
        'verification_date',
    ];

    /**
     * The attributes that should be cast.
     * The 'encrypted' cast automatically encrypts data before storing and decrypts on retrieval.
     * Ensure your APP_KEY is set and never changes.
     */
    protected $casts = [
        // 🚨 CRITICAL: This is where Laravel's built-in encryption is used.
        'data_value' => 'encrypted',
        'verification_date' => 'datetime',
    ];

    // --- RELATIONSHIPS ---

    /**
     * Get the user associated with the data point.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get the document that sourced and verified this data point.
     */
    public function sourceDocument(): BelongsTo
    {
        return $this->belongsTo(KycDocument::class, 'source_document_id');
    }
}
