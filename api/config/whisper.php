<?php

return [
    // Answers a person can generate per day, per plan. null = unlimited.
    'plans' => [
        'free' => ['label' => 'Free', 'daily_answers' => 10],
        'pro' => ['label' => 'Pro', 'daily_answers' => null],
    ],

    'groq' => [
        'key' => env('GROQ_API_KEY'),
        'model' => env('GROQ_MODEL', 'openai/gpt-oss-120b'),
        'whisper_model' => env('GROQ_WHISPER_MODEL', 'whisper-large-v3-turbo'),
        'base' => 'https://api.groq.com/openai/v1',
    ],

    'max_resume_chars' => 12000,
    'max_audio_kb' => 4096,
];
