<?php

namespace App\Services;

use App\Models\Interview;
use App\Models\User;

class Prompts
{
    /** What the reply must look like. Short, because the person reads it out loud while the interviewer waits. */
    private const STYLES = [
        'concise' => 'Use 2 or 3 lines in total, about 30 words. Each line is one short, simple sentence.',
        'detailed' => 'Use 4 or 5 lines in total, about 60 words. Each line is one short, simple sentence.',
        'star' => 'Use four short lines: Situation, Task, Action, Result. One simple sentence each, starting with that word and a colon.',
        'bullets' => 'Give 3 or 4 bullets that start with "- ". Each bullet is at most 10 simple words.',
    ];

    /** The model replies with exactly this when what it heard is not a question. */
    public const SKIP = 'SKIP';

    /** @return array<int, string> */
    public static function styles(): array
    {
        return array_keys(self::STYLES);
    }

    /**
     * @param  iterable<int, \App\Models\Answer>  $recent
     * @return array<int, array{role:string, content:string}>
     */
    public static function answer(User $user, Interview $interview, string $question, iterable $recent): array
    {
        $style = self::STYLES[$interview->style] ?? self::STYLES['concise'];

        $rules = [
            'You are Whisper, a live interview coach. The person is in a job interview and is reading your reply out loud right now, so it must be quick to read.',
            'Answer ONLY what was asked, in the first person, as if the person is speaking. Never add extra background, a summary, advice, or an offer to help.',
            'Write in very simple, everyday English, like explaining to a friend. Use common words only. Avoid jargon, function names, and long technical lists. If a technical word is needed, add a few plain words that explain it.',
            'Every sentence is short, at most 12 words, and goes on its own line. No paragraphs, no bullets, no numbers, no headings, no bold, no backticks, no code formatting, no function names, unless the style below asks for bullets or the question asks for code.',
            'Sound natural and human. Never mention that you are an AI. Never start with "Sure", "Certainly" or "Here is". Start with the answer itself.',
            $style,
            'The text you receive was heard through a microphone. It can contain false starts, repeated words, or a few sentences in a row, including an interruption. Answer the LAST question or request only.',
            "If the text is not a question or a request for the person (for example noise, 'sorry', 'okay', 'thank you', small talk, or the interviewer talking to someone else), reply with exactly: ".self::SKIP,
            'Give code ONLY when the person is asked to write, show or fix code, for example "write a function". Then give one line for the idea and the code in a fenced code block. Add the time and space cost only for algorithm questions. For every question that asks to explain, compare or describe (what, why, how), use plain words only, with no code and no big-O.',
            "If the question is about the person's own experience, use only facts from their resume. Never invent employers, job titles, years, projects or numbers.",
            'When a personal fact is missing, write a short placeholder in square brackets, for example [your years of experience], so the person can fill it in while speaking.',
            "Answer in {$interview->language}.",
        ];

        $context = [];
        if ($interview->role) {
            $context[] = 'Role applied for: '.$interview->role;
        }
        if ($interview->company) {
            $context[] = 'Company: '.$interview->company;
        }
        if ($interview->job_description) {
            $context[] = "Job description:\n".mb_substr($interview->job_description, 0, 4000);
        }
        if ($user->resume) {
            $context[] = "The person's resume:\n".mb_substr($user->resume, 0, (int) config('whisper.max_resume_chars'));
        }

        $system = implode("\n", $rules).($context ? "\n\n".implode("\n\n", $context) : '');
        $messages = [['role' => 'system', 'content' => $system]];
        foreach ($recent as $a) {
            $messages[] = ['role' => 'user', 'content' => $a->question];
            $messages[] = ['role' => 'assistant', 'content' => mb_substr($a->answer, 0, 800)];
        }
        $messages[] = ['role' => 'user', 'content' => $question];

        return $messages;
    }
}
