<?php

namespace App\Services;

use App\Models\Interview;
use App\Models\User;

class Prompts
{
    private const STYLES = [
        'concise' => 'Give a short answer a person can say in about 30 to 45 seconds: 3 to 5 sentences.',
        'detailed' => 'Give a fuller answer that takes about 1 to 2 minutes to say. Use clear short paragraphs.',
        'star' => 'Use the STAR format for behavioural questions. Label the parts Situation, Task, Action, Result, one short paragraph each.',
        'bullets' => 'Give 3 to 6 short bullet points the person can speak from. No long sentences.',
    ];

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
        $system = 'You are Whisper, a live interview coach. The person is in a job interview and needs a ready answer to the question they just heard. '
            .'Write the answer in the first person, as if they are speaking. Sound natural and human, not like a template. '
            .'Never mention that you are an AI or that this was generated. Do not add a preface like "Sure" or "Here is the answer". '
            ."Start with the answer itself.\n\n".$style;
        $system .= "\n\nFor coding questions: say the approach in one or two sentences, then give the code in a fenced code block, then the time and space complexity in one line."
            ."\nIf the question is about the person's own experience, use only facts from their resume. Never invent employers, job titles, years, projects or numbers."
            ."\nWhen a personal fact is missing, write a short placeholder in square brackets, for example [your years of experience] or [a project you are proud of], so the person can fill it in while speaking."
            ."\nAnswer in {$interview->language}. Use plain text and simple Markdown only.";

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

        $messages = [['role' => 'system', 'content' => $system.($context ? "\n\n".implode("\n\n", $context) : '')]];
        foreach ($recent as $a) {
            $messages[] = ['role' => 'user', 'content' => $a->question];
            $messages[] = ['role' => 'assistant', 'content' => mb_substr($a->answer, 0, 1500)];
        }
        $messages[] = ['role' => 'user', 'content' => $question];

        return $messages;
    }
}
