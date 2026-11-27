<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['user_id', 'question', 'answer'])]
class Answer extends Model
{
    public function interview(): BelongsTo
    {
        return $this->belongsTo(Interview::class);
    }
}
