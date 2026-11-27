<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Groq;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use App\Services\GroqException;

class TranscribeController extends Controller
{
    public function store(Request $request, Groq $groq): JsonResponse
    {
        $request->validate([
            'audio' => ['required', 'file', 'max:'.config('whisper.max_audio_kb')],
            'language' => ['nullable', 'string', 'size:2'],
        ]);
        try {
            $text = $groq->transcribe($request->file('audio'), $request->input('language'));
        } catch (GroqException $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }

        return response()->json(['text' => $text]);
    }
}
