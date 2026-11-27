const STEPS = [
  { n: '1', title: 'Add your resume', text: 'Upload a PDF or Word file once. Answers are written from your real experience, not from a template.' },
  { n: '2', title: 'Start an interview', text: 'Pick the role, paste the job description and choose the language and answer style.' },
  { n: '3', title: 'Listen and answer', text: 'Whisper hears the question from your microphone or a meeting tab and writes the answer while you read.' },
]

const FEATURES = [
  ['Live listening', 'Hears the question, waits for the pause, then answers on its own.'],
  ['Made from your resume', 'Uses your own projects and skills. Missing facts are marked so you fill them in.'],
  ['Coding questions', 'Short approach, a code block and the time and space cost.'],
  ['Your language', 'English, Urdu, Hindi, Arabic, Spanish, French or German.'],
  ['Four answer styles', 'Concise, detailed, STAR for behavioural questions, or bullet points.'],
  ['History', 'Every question and answer is saved, so you can revise before the real one.'],
]

export default function Home({ signedIn }: { signedIn: boolean }) {
  return (
    <div>
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-14 sm:px-6 sm:pt-20">
        <div className="max-w-2xl">
          <p className="chip bg-brand-100 text-brand-800">Interview copilot</p>
          <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Hear the question. Get the answer. Stay calm.</h1>
          <p className="mt-4 text-lg leading-relaxed text-gray-600">
            Whisper listens to the interview question and writes a ready answer from your resume in seconds. Practise with it first, then use it with confidence.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href={signedIn ? '#/app' : '#/register'} className="btn-primary !px-5 !py-3">
              {signedIn ? 'Open my dashboard' : 'Start free'}
            </a>
            <a href="#how" className="btn-ghost !px-5 !py-3">
              How it works
            </a>
          </div>
          <p className="mt-3 text-sm text-gray-500">Free plan: 10 answers a day. No card needed.</p>
        </div>

        <div className="card mt-10 max-w-2xl p-4 sm:p-5" aria-label="Example">
          <p className="label">Interviewer</p>
          <p className="mt-1 text-sm">Tell me about a time you fixed a slow page.</p>
          <p className="label mt-4 text-brand-700">Whisper</p>
          <p className="mt-1 text-sm leading-relaxed text-gray-700">
            In my last project the dashboard took about six seconds to load. I profiled it, found one query running inside a loop, and replaced it with a single join plus an index. The page dropped under one second, and I added a test so it stays that way.
          </p>
        </div>
      </section>

      <section id="how" className="border-y border-gray-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight">How it works</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="card p-5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white">{s.n}</span>
                <h3 className="mt-3 font-bold">{s.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-gray-600">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight">What you get</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([title, text]) => (
            <div key={title} className="card p-5">
              <h3 className="font-bold">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-gray-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-gray-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight">Plans</h2>
          <div className="mt-6 grid max-w-3xl gap-4 sm:grid-cols-2">
            <div className="card p-5">
              <h3 className="font-bold">Free</h3>
              <p className="mt-1 text-sm text-gray-600">10 answers a day, all features.</p>
            </div>
            <div className="card border-brand-600 p-5">
              <h3 className="font-bold">Pro</h3>
              <p className="mt-1 text-sm text-gray-600">Unlimited answers. Coming soon at a lower price than other interview copilots.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
