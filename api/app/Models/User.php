<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable(['name', 'email', 'password', 'resume'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function interviews(): HasMany
    {
        return $this->hasMany(Interview::class);
    }

    public function answers(): HasMany
    {
        return $this->hasMany(Answer::class);
    }

    /** Daily answer limit for this user's plan. Null means unlimited. */
    public function dailyLimit(): ?int
    {
        return config("whisper.plans.{$this->plan}.daily_answers", config('whisper.plans.free.daily_answers'));
    }

    public function usedToday(): int
    {
        return $this->answers()->where('created_at', '>=', now()->startOfDay())->count();
    }
}
