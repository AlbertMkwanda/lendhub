<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LoanResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray($request)
    {
        return [
            'id' => $this->id,
            'amount_requested' => (float) $this->amount_requested,
            'amount_funded' => (float) $this->amount_funded,
            'funding_progress_percentage' => (float) ($this->amount_requested > 0 ? ($this->amount_funded / $this->amount_requested) * 100 : 0),
            'annual_percentage_rate' => (float) $this->annual_percentage_rate,
            'term_months' => (int) $this->term_months,
            'risk_rating' => $this->risk_rating,
            'purpose' => $this->purpose,
            'funding_deadline' => $this->funding_deadline,
            'created_at' => $this->created_at->format('Y-m-d H:i:s'),
        ];
    }
}
