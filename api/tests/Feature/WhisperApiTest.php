<?php

namespace Tests\Feature;

use App\Models\Interview;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class WhisperApiTest extends TestCase
{
    use RefreshDatabase;

    private function sse(string ...$pieces): string
    {
        $out = '';
        foreach ($pieces as $p) {
            $out .= 'data: '.json_encode(['choices' => [['delta' => ['content' => $p]]]])."\n\n";
        }

        return $out."data: [DONE]\n\n";
    }

    private function makeInterview(User $user): Interview
    {
        return $user->interviews()->create(['title' => 'Laravel @ Acme', 'language' => 'English', 'style' => 'concise']);
    }

    public function test_register_returns_a_token_and_the_free_plan(): void
    {
        $res = $this->postJson('/api/register', ['name' => 'Ayesha', 'email' => 'a@example.com', 'password' => 'password123']);

        $res->assertCreated()->assertJsonPath('user.plan', 'free')->assertJsonPath('user.usage.limit', 10);
        $this->assertNotEmpty($res->json('token'));
    }

    public function test_register_rejects_a_short_password_and_a_used_email(): void
    {
        $this->postJson('/api/register', ['name' => 'A', 'email' => 'a@example.com', 'password' => 'short'])->assertUnprocessable();
        User::factory()->create(['email' => 'taken@example.com']);
        $this->postJson('/api/register', ['name' => 'A', 'email' => 'taken@example.com', 'password' => 'password123'])->assertUnprocessable();
    }

    public function test_login_checks_the_password(): void
    {
        User::factory()->create(['email' => 'a@example.com', 'password' => 'password123']);

        $this->postJson('/api/login', ['email' => 'a@example.com', 'password' => 'wrong-password'])->assertUnprocessable();
        $this->postJson('/api/login', ['email' => 'a@example.com', 'password' => 'password123'])->assertOk()->assertJsonStructure(['token', 'user']);
    }

    public function test_private_routes_need_a_token(): void
    {
        $this->getJson('/api/me')->assertUnauthorized();
        $this->getJson('/api/interviews')->assertUnauthorized();
    }

    public function test_a_person_cannot_open_or_delete_someone_elses_interview(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $interview = $this->makeInterview($owner);

        $this->actingAs($other, 'sanctum')->getJson("/api/interviews/{$interview->id}")->assertNotFound();
        $this->actingAs($other, 'sanctum')->deleteJson("/api/interviews/{$interview->id}")->assertNotFound();
        $this->actingAs($other, 'sanctum')->postJson("/api/interviews/{$interview->id}/answers", ['question' => 'Tell me about yourself'])->assertNotFound();
        $this->assertDatabaseHas('interviews', ['id' => $interview->id]);
    }

    public function test_the_resume_is_saved_and_limited_in_size(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')->patchJson('/api/me', ['resume' => 'PHP, Laravel'])->assertOk()->assertJsonPath('user.resume', 'PHP, Laravel');
        $this->actingAs($user, 'sanctum')->patchJson('/api/me', ['resume' => str_repeat('a', 12001)])->assertUnprocessable();
    }

    public function test_an_answer_streams_is_saved_and_counts_towards_usage(): void
    {
        config(['whisper.groq.key' => 'test-key']);
        Http::fake(['api.groq.com/*' => Http::response($this->sse('I build ', 'APIs.'), 200, ['Content-Type' => 'text/event-stream'])]);
        $user = User::factory()->create(['resume' => 'Laravel developer']);
        $interview = $this->makeInterview($user);

        $res = $this->actingAs($user, 'sanctum')->post("/api/interviews/{$interview->id}/answers", ['question' => 'Tell me about yourself'], ['Accept' => 'text/event-stream']);

        $res->assertOk();
        $body = $res->streamedContent();
        $this->assertStringContainsString('"t":"I build "', $body);
        $this->assertStringContainsString('"done":true', $body);
        $this->assertDatabaseHas('answers', ['interview_id' => $interview->id, 'user_id' => $user->id, 'answer' => 'I build APIs.']);
        $this->assertSame(1, $user->usedToday());
    }

    public function test_something_that_is_not_a_question_is_skipped_and_not_saved_or_counted(): void
    {
        config(['whisper.groq.key' => 'test-key']);
        Http::fake(['api.groq.com/*' => Http::response($this->sse('SK', 'IP'), 200)]);
        $user = User::factory()->create();
        $interview = $this->makeInterview($user);

        $body = $this->actingAs($user, 'sanctum')->post("/api/interviews/{$interview->id}/answers", ['question' => "I'm sorry."])->streamedContent();

        $this->assertStringContainsString('"skip":true', $body);
        $this->assertStringNotContainsString('"t":"SK"', $body);
        $this->assertDatabaseCount('answers', 0);
        $this->assertSame(0, $user->usedToday());
    }

    public function test_an_answer_that_starts_like_skip_but_is_not_is_still_sent(): void
    {
        config(['whisper.groq.key' => 'test-key']);
        Http::fake(['api.groq.com/*' => Http::response($this->sse('SK', 'ILLS: PHP, Laravel'), 200)]);
        $user = User::factory()->create();
        $interview = $this->makeInterview($user);

        $body = $this->actingAs($user, 'sanctum')->post("/api/interviews/{$interview->id}/answers", ['question' => 'What are your skills?'])->streamedContent();

        $this->assertStringContainsString('SKILLS: PHP, Laravel', $body);
        $this->assertStringNotContainsString('"skip"', $body);
        $this->assertDatabaseHas('answers', ['answer' => 'SKILLS: PHP, Laravel']);
    }

    public function test_the_prompt_asks_for_short_answers_to_the_last_question(): void
    {
        config(['whisper.groq.key' => 'test-key']);
        Http::fake(['api.groq.com/*' => Http::response($this->sse('ok'), 200)]);
        $user = User::factory()->create();
        $interview = $this->makeInterview($user);

        $this->actingAs($user, 'sanctum')->post("/api/interviews/{$interview->id}/answers", ['question' => 'Tell me about yourself'])->streamedContent();

        Http::assertSent(function ($request) {
            $system = $request['messages'][0]['content'] ?? '';

            return str_contains($system, 'ONLY what was asked') && str_contains($system, 'LAST question') && str_contains($system, 'very simple') && str_contains($system, 'about 30 words');
        });
    }

    public function test_the_prompt_contains_the_resume_and_the_language(): void
    {
        config(['whisper.groq.key' => 'test-key']);
        Http::fake(['api.groq.com/*' => Http::response($this->sse('ok'), 200)]);
        $user = User::factory()->create(['resume' => 'Worked at Cosmos Soft']);
        $interview = $user->interviews()->create(['title' => 't', 'language' => 'Urdu', 'style' => 'star']);

        $this->actingAs($user, 'sanctum')->post("/api/interviews/{$interview->id}/answers", ['question' => 'Why this job?'])->streamedContent();

        Http::assertSent(function ($request) {
            $system = $request['messages'][0]['content'] ?? '';

            return str_contains($system, 'Worked at Cosmos Soft') && str_contains($system, 'Answer in Urdu') && str_contains($system, 'Situation, Task, Action, Result');
        });
    }

    public function test_the_free_plan_stops_at_its_daily_limit_but_pro_does_not(): void
    {
        config(['whisper.groq.key' => 'test-key']);
        Http::fake(['api.groq.com/*' => Http::response($this->sse('ok'), 200)]);
        $user = User::factory()->create();
        $interview = $this->makeInterview($user);
        for ($i = 0; $i < 10; $i++) {
            $interview->answers()->create(['user_id' => $user->id, 'question' => "q{$i}", 'answer' => 'a']);
        }

        $this->actingAs($user, 'sanctum')->postJson("/api/interviews/{$interview->id}/answers", ['question' => 'One more question'])
            ->assertStatus(429)->assertJsonPath('message', fn ($m) => str_contains($m, 'Free plan'));

        $user->forceFill(['plan' => 'pro'])->save();
        $this->actingAs($user->fresh(), 'sanctum')->post("/api/interviews/{$interview->id}/answers", ['question' => 'One more question'])->assertOk();
    }

    public function test_a_groq_failure_is_shown_kindly_and_nothing_is_saved(): void
    {
        config(['whisper.groq.key' => 'test-key']);
        Http::fake(['api.groq.com/*' => Http::response(['error' => ['message' => 'rate']], 429)]);
        $user = User::factory()->create();
        $interview = $this->makeInterview($user);

        $body = $this->actingAs($user, 'sanctum')->post("/api/interviews/{$interview->id}/answers", ['question' => 'Tell me about yourself'])->streamedContent();

        $this->assertStringContainsString('busy right now', $body);
        $this->assertDatabaseCount('answers', 0);
    }

    public function test_a_database_error_never_reaches_the_person(): void
    {
        config(['whisper.groq.key' => 'test-key']);
        Http::fake(['api.groq.com/*' => Http::response($this->sse('ok'), 200)]);
        $user = User::factory()->create();
        $interview = $this->makeInterview($user);
        \App\Models\Answer::creating(fn () => throw new \RuntimeException('SQLSTATE[HY000] secret table details'));

        $body = $this->actingAs($user, 'sanctum')->post("/api/interviews/{$interview->id}/answers", ['question' => 'Tell me about yourself'])->streamedContent();

        $this->assertStringContainsString('Something went wrong', $body);
        $this->assertStringNotContainsString('SQLSTATE', $body);
    }

    public function test_transcribe_returns_the_text(): void
    {
        config(['whisper.groq.key' => 'test-key']);
        Http::fake(['api.groq.com/*' => Http::response(['text' => ' Tell me about yourself. '], 200)]);
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->post('/api/transcribe', ['audio' => UploadedFile::fake()->create('a.webm', 20, 'audio/webm'), 'language' => 'en'], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('text', 'Tell me about yourself.');
    }

    public function test_transcribe_waits_and_retries_when_the_speech_model_is_busy(): void
    {
        config(['whisper.groq.key' => 'test-key']);
        Http::fake(['api.groq.com/*' => Http::sequence()
            ->push(['error' => ['message' => 'rpm']], 429, ['retry-after' => '1'])
            ->push(['text' => 'Why this role?'], 200)]);
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->post('/api/transcribe', ['audio' => UploadedFile::fake()->create('a.webm', 20, 'audio/webm')], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('text', 'Why this role?');
        Http::assertSentCount(2);
    }

    public function test_the_key_is_never_sent_to_the_browser(): void
    {
        config(['whisper.groq.key' => 'gsk_secret_value']);
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')->getJson('/api/me')->assertOk();
        $this->assertStringNotContainsString('gsk_secret_value', $this->actingAs($user, 'sanctum')->getJson('/api/me')->getContent());
    }
}
