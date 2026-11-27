<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Interview;
use App\Services\Groq;
use App\Services\Prompts;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use App\Services\GroqException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class AnswerController extends Controller
{
    /** Streams the answer as server-sent events: {"t": "text"} pieces, then {"done": true}. */
    public function store(Request $request, Interview $interview, Groq $groq): StreamedResponse|JsonResponse
    {
        $user = $request->user();
        abort_unless($interview->user_id === $user->id, 404);
        $data = $request->validate(['question' => ['required', 'string', 'min:3', 'max:2000']]);
        $question = trim($data['question']);

        $limit = $user->dailyLimit();
        if ($limit !== null && $user->usedToday() >= $limit) {
            return response()->json(['message' => "You used all {$limit} answers for today on the Free plan. Upgrade for unlimited answers."], 429);
        }

        $recent = $interview->answers()->latest()->limit(4)->get()->reverse()->values();
        $messages = Prompts::answer($user, $interview, $question, $recent);

        return response()->stream(function () use ($groq, $messages, $interview, $user, $question) {
            $send = function (array $payload) {
                echo 'data: '.json_encode($payload, JSON_UNESCAPED_UNICODE)."\n\n";
                if (ob_get_level() > 0) {
                    @ob_flush();
                }
                flush();
            };
            try {
                // A reply of exactly SKIP means "that was not a question". Hold the first few letters back until we know.
                $held = '';
                $decided = false;
                $full = trim($groq->stream($messages, function (string $piece) use ($send, &$held, &$decided) {
                    if ($decided) {
                        return $send(['t' => $piece]);
                    }
                    $held .= $piece;
                    $probe = strtoupper(trim($held));
                    if (strlen($probe) < strlen(Prompts::SKIP) && str_starts_with(Prompts::SKIP, $probe)) {
                        return;
                    }
                    $decided = true;
                    if ($probe !== Prompts::SKIP) {
                        $send(['t' => $held]);
                    }
                }));
                if (strtoupper(rtrim($full, ". \n")) === Prompts::SKIP) {
                    $send(['skip' => true]);

                    return;
                }
                if ($full === '') {
                    $send(['error' => 'The AI sent an empty answer. Please try again.']);

                    return;
                }
                $saved = $interview->answers()->create(['user_id' => $user->id, 'question' => $question, 'answer' => $full]);
                $send(['done' => true, 'id' => $saved->id, 'used' => $user->usedToday(), 'limit' => $user->dailyLimit()]);
            } catch (Throwable $e) {
                report($e);
                $send(['error' => $e instanceof GroqException ? $e->getMessage() : 'Something went wrong. Please try again.']);
            }
        }, 200, [
            'Content-Type' => 'text/event-stream',
            'Cache-Control' => 'no-cache, no-transform',
            'X-Accel-Buffering' => 'no',
        ]);
    }
}
