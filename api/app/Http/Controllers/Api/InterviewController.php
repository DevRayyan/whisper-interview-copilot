<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Interview;
use App\Services\Prompts;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class InterviewController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $rows = $request->user()->interviews()->withCount('answers')->latest()->limit(100)->get();

        return response()->json(['interviews' => $rows]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title' => ['nullable', 'string', 'max:120'],
            'role' => ['nullable', 'string', 'max:120'],
            'company' => ['nullable', 'string', 'max:120'],
            'job_description' => ['nullable', 'string', 'max:6000'],
            'language' => ['nullable', 'string', 'max:40'],
            'style' => ['nullable', Rule::in(Prompts::styles())],
        ]);
        $role = trim($data['role'] ?? '');
        $company = trim($data['company'] ?? '');
        $title = trim($data['title'] ?? '');
        if ($title === '') {
            $title = trim($role.($company !== '' ? ' @ '.$company : ''));
        }
        $data['title'] = $title !== '' ? $title : 'Interview '.now()->format('j M, g:i A');
        $data['language'] = $data['language'] ?? 'English';
        $data['style'] = $data['style'] ?? 'concise';
        $interview = $request->user()->interviews()->create($data);

        return response()->json(['interview' => $interview], 201);
    }

    public function show(Request $request, Interview $interview): JsonResponse
    {
        abort_unless($interview->user_id === $request->user()->id, 404);

        return response()->json(['interview' => $interview, 'answers' => $interview->answers()->oldest()->get()]);
    }

    public function destroy(Request $request, Interview $interview): JsonResponse
    {
        abort_unless($interview->user_id === $request->user()->id, 404);
        $interview->delete();

        return response()->json(['ok' => true]);
    }
}
