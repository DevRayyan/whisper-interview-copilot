<p align="center">
  <img src="web/public/brand/whisper-logo.svg" alt="Whisper" height="64" />
</p>

# Whisper

A live interview copilot. Whisper listens to the interview question and writes a ready answer from your resume, in seconds. Practise with it first, then use it with confidence.

**Live app: https://whisper.corevistamedia.com**

Use it to prepare and to practise, and follow the rules of the company you are interviewing with.

<p align="center">
  <img src="docs/landing.png" alt="Whisper landing page" width="49%" />
  <img src="docs/dashboard.png" alt="Whisper dashboard with the interview setup and resume" width="49%" />
</p>

## What it does

| | |
|---|---|
| **Live listening** | Hears the question from your microphone or a meeting tab (Groq Whisper) and starts writing the moment the speaker pauses. If a new question comes in, the old answer stops and the new one starts. Noise, "sorry" and small talk are ignored. |
| **Made from your resume** | Upload a PDF or Word file once. Answers use your real experience. A missing fact is shown as `[a placeholder]` for you to fill in, never invented. |
| **Coding questions** | A short approach, a code block, and the time and space cost. |
| **Languages** | English, Urdu, Hindi, Arabic, Spanish, French, German. |
| **Short answers** | Only what was asked, as 1 to 3 short lines or bullets (about 40 words), so you can read them out loud. Styles: concise, detailed, STAR, bullets. |
| **History** | Every question and answer is saved per interview. |
| **Plans** | Free (10 answers a day) and Pro (unlimited). Limits live in `api/config/whisper.php`. |

## How it is built

```
api/   Laravel 13, MySQL, Sanctum tokens. Talks to Groq. The key never reaches the browser.
web/   React 18, Vite, TypeScript, Tailwind, Google Sans. Built into api/public/spa.
```

- `POST /api/interviews/{id}/answers` streams the answer as server-sent events and saves it when it is complete.
- `POST /api/transcribe` sends a short audio clip to Groq `whisper-large-v3-turbo`.
- The browser cuts the recording where the speaker pauses, so one spoken question is one request. Silence is never sent. If the speech model is busy (rate limit), the server waits and retries.
- The answer model is `openai/gpt-oss-120b` on Groq. Change `GROQ_MODEL` to use another one.

## Run it on your computer

You need PHP 8.3, Composer, Node 18 and MySQL.

```bash
# 1. Backend
cd api
composer install
cp .env.example .env
php artisan key:generate
# create a database called "whisper", set DB_* and GROQ_API_KEY in .env
php artisan migrate
php artisan serve --port=8765

# 2. Front end (in a second terminal)
cd web
npm install
npm run dev          # http://localhost:5173, /api is proxied to port 8765
```

## Tests

```bash
cd api && php artisan test     # sign-up, ownership, streaming, limits, errors
cd web && npm test             # parsing, formatting, routing
```

## Build for the server

```bash
cd web && npm run build        # writes api/public/spa
```

Upload `api/` (without `vendor`, `node_modules` and `.env`), run `composer install --no-dev --optimize-autoloader`, set the `.env` values on the server, then run `php artisan migrate --force` and `php artisan config:cache`. Point the web root at `api/public`.

## Settings (`api/.env`)

| Name | What it is |
|---|---|
| `GROQ_API_KEY` | Your Groq key. Replace it with a paid key when you need more speed. |
| `GROQ_MODEL` | Model that writes the answers. |
| `GROQ_WHISPER_MODEL` | Model that turns speech into text. |
| `DB_*` | MySQL connection. |

## Make someone a Pro user

```bash
php artisan tinker
>>> App\Models\User::where('email', 'a@b.com')->update(['plan' => 'pro']);
```

## Licence

MIT
