<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="web/public/brand/whisper-logo-light.svg">
    <img src="web/public/brand/whisper-logo.svg" alt="Whisper" width="300">
  </picture>
</p>

<p align="center"><strong>Hear the question. Get the answer. Stay calm.</strong></p>

<p align="center">
  A product of <a href="https://corevistamedia.com">CoreVistaMedia</a> ·
  <a href="mailto:sales@corevistamedia.com">sales@corevistamedia.com</a>
</p>

Whisper is a live interview copilot. It listens to the interview question and writes a short, ready answer from your own resume in seconds, so you can read it out loud. Practise with it first, then use it with confidence. Live at [whisper.corevistamedia.com](https://whisper.corevistamedia.com).

Use it to prepare and to practise, and follow the rules of the company you are interviewing with.

## Tech stack

- **API:** PHP 8.3, Laravel 13, Sanctum tokens and MySQL
- **App:** React 18, TypeScript, Vite 5 and Tailwind CSS 3, with Google Sans
- **AI:** Groq. `whisper-large-v3-turbo` turns speech into text and `openai/gpt-oss-120b` writes the answers
- PHPUnit and Vitest

## Features

| Area | What it does |
|---|---|
| **Live listening** | Hears the question from the microphone or a meeting tab and starts writing the moment the speaker pauses |
| **Interruptions** | A new question stops the answer that is still being written and starts the next one. Two parts of one sentence are joined |
| **Ignores noise** | "Sorry", "okay", small talk and background sound get no answer and use no daily quota |
| **Simple, short answers** | Plain everyday English, 2 or 3 short lines (about 30 words), one sentence per line, no bullets. Only what was asked. Styles: concise, detailed, STAR and bullets |
| **Made from your resume** | Upload a PDF or Word file once. Missing facts show as `[a placeholder]` for you to fill in, never invented |
| **Coding questions** | Code only when you are asked to write or fix code, with one line for the idea. Questions that ask to explain get plain words |
| **Languages** | English, Urdu, Hindi, Arabic, Spanish, French and German |
| **Typed questions** | Type a question when you cannot use the microphone |
| **History** | Every question and answer is saved per interview |
| **Plans** | Free (10 answers a day) and Pro (unlimited). Limits are in `api/config/whisper.php` |
| **Security** | The Groq key stays on the server, answers are streamed through the API, every interview is checked to belong to its owner, and sign-in and uploads are rate limited |

## Project structure

| Folder | Contents |
|---|---|
| `api/` | The API (Laravel). Sign-in, interviews, answers, speech to text, plans |
| `api/app/Services/` | `Groq` (speech and chat requests, retries) and `Prompts` (what the answer must look like) |
| `api/tests/` | Feature tests with Groq faked |
| `web/` | The app (React) |
| `web/src/lib/listen.ts` | Records the microphone and cuts the audio where the speaker pauses |
| `web/scripts/make-logo.mjs` | Builds the logo files in `web/public/brand/` |

In production the React build is served by Laravel from `api/public/spa`, so the app and the API share one address.

## Local setup

You need PHP 8.3, Composer, Node.js 18 or newer and MySQL.

**API**

```bash
cd api
composer install
cp .env.example .env
php artisan key:generate
```

Create a database called `whisper`, set the `DB_*` values and `GROQ_API_KEY` in `.env`, then:

```bash
php artisan migrate
php artisan serve --port=8765
```

**App**, in a second terminal:

```bash
cd web
npm install
npm run dev
```

The app runs on port 5173 and sends `/api` to port 8765.

## Tests

```bash
cd api && php artisan test
cd web && npm test && npx tsc --noEmit
```

The API tests cover sign-up and sign-in, ownership of interviews, streaming, the daily limit, skipped noise, retries when Groq is busy, and that no database error or key reaches the browser.

## Environment settings

Set these in `api/.env`.

| Setting | Purpose |
|---|---|
| `APP_ENV`, `APP_DEBUG`, `APP_URL` | Application mode and public address. Keep `APP_DEBUG=false` on a public server |
| `DB_*` | MySQL connection |
| `GROQ_API_KEY` | Your Groq key. Use a paid key when many people use the app at once |
| `GROQ_MODEL` | Model that writes the answers |
| `GROQ_WHISPER_MODEL` | Model that turns speech into text |

## Deployment

Pushing to GitHub does **not** update the live site. Deployment is a separate step:

1. Run `npm run build` in `web/`. It writes the app to `api/public/spa`.
2. Upload `api/` without `vendor`, `node_modules`, `tests`, `.env`, `storage` and `bootstrap/cache`.
3. On the server, run `composer install --no-dev --optimize-autoloader` and `php artisan migrate --force`.
4. Keep the application outside the web root. The web folder holds `index.php`, `.htaccess` and `spa/`. Its `index.php` loads the application from its real path and calls `usePublicPath(__DIR__)`.
5. Check the live pages, then sign in and ask one question.

To make someone a Pro user:

```bash
php artisan tinker
>>> App\Models\User::where('email', 'a@b.com')->update(['plan' => 'pro']);
```

## Security

Never commit `.env` files, API keys or database passwords. Replace any secret that has been shared in a chat, ticket or screenshot. Add a test for every new endpoint that handles a person's data. No software is guaranteed to be free of vulnerabilities, so keep dependencies up to date.

## Copyright

© 2026 CoreVistaMedia. All rights reserved.
