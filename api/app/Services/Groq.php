<?php

namespace App\Services;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/** Talks to Groq. The API key lives only on the server. */
class Groq
{
    private function http(): PendingRequest
    {
        $key = config('whisper.groq.key');
        if (! $key) {
            throw new GroqException('The AI service is not set up yet.');
        }

        return Http::withToken($key)->baseUrl(config('whisper.groq.base'))->timeout(60);
    }

    /** Speech to text. Returns the plain transcript. */
    public function transcribe(UploadedFile $audio, ?string $language = null): string
    {
        $bytes = file_get_contents($audio->getRealPath());
        $fields = ['model' => config('whisper.groq.whisper_model'), 'response_format' => 'json', 'temperature' => 0];
        if ($language) {
            $fields['language'] = $language;
        }
        // The speech model allows a limited number of requests a minute. When it says "wait", wait a moment and try again.
        for ($attempt = 1; ; $attempt++) {
            $res = $this->http()->attach('file', $bytes, $audio->getClientOriginalName() ?: 'audio.webm')->post('/audio/transcriptions', $fields);
            if ($res->status() !== 429 || $attempt >= 3) {
                break;
            }
            sleep(max(1, min(4, (int) ceil((float) $res->header('retry-after')))));
        }
        if ($res->failed()) {
            throw new GroqException($this->errorText($res->status(), $res->json('error.message')));
        }

        return trim((string) $res->json('text'));
    }

    /**
     * Streams a chat answer. Calls $onToken with each piece of text and returns the full answer.
     *
     * @param  array<int, array{role:string, content:string}>  $messages
     */
    public function stream(array $messages, callable $onToken): string
    {
        $model = config('whisper.groq.model');
        $body = ['model' => $model, 'messages' => $messages, 'stream' => true, 'temperature' => 0.5, 'max_tokens' => 1200];
        if (str_contains($model, 'gpt-oss')) {
            $body['reasoning_effort'] = 'low';
        }

        $res = $this->http()->withOptions(['stream' => true])->timeout(90)->post('/chat/completions', $body);
        if ($res->failed()) {
            throw new GroqException($this->errorText($res->status(), $res->json('error.message')));
        }

        $stream = $res->toPsrResponse()->getBody();
        $buffer = '';
        $full = '';
        while (! $stream->eof()) {
            $buffer .= $stream->read(1024);
            while (($pos = strpos($buffer, "\n")) !== false) {
                $line = trim(substr($buffer, 0, $pos));
                $buffer = substr($buffer, $pos + 1);
                if (! str_starts_with($line, 'data:')) {
                    continue;
                }
                $data = trim(substr($line, 5));
                if ($data === '[DONE]') {
                    break 2;
                }
                $piece = json_decode($data, true)['choices'][0]['delta']['content'] ?? '';
                if ($piece !== '') {
                    $full .= $piece;
                    $onToken($piece);
                }
            }
        }

        return $full;
    }

    private function errorText(int $status, ?string $message): string
    {
        return match (true) {
            $status === 429 => 'The AI is busy right now. Please try again in a few seconds.',
            $status === 401 => 'The AI service key is not valid. Please contact support.',
            default => $message ? 'The AI could not answer: '.$message : 'The AI could not answer. Please try again.',
        };
    }
}
