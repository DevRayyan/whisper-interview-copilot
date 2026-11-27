import { useEffect, useRef, useState } from 'react'
import { api, type Interview, type Style, type User } from '../lib/api'
import { LANGUAGES } from '../lib/format'
import { go } from '../lib/route'
import { readResumeFile } from '../lib/resumeFile'

interface Props {
  user: User
  onUser: (u: User) => void
}

const STYLES: { id: Style; label: string; hint: string }[] = [
  { id: 'concise', label: 'Concise', hint: 'About 30 seconds' },
  { id: 'detailed', label: 'Detailed', hint: '1 to 2 minutes' },
  { id: 'star', label: 'STAR', hint: 'For behavioural questions' },
  { id: 'bullets', label: 'Bullets', hint: 'Points to speak from' },
]

function ResumeCard({ user, onUser }: Props) {
  const [text, setText] = useState(user.resume)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const dirty = text !== user.resume

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    setNote('')
    try {
      setText((await readResumeFile(file)).slice(0, 12000))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that file.')
    }
  }

  async function save() {
    setBusy(true)
    setError('')
    setNote('')
    try {
      const r = await api.saveProfile({ resume: text })
      onUser(r.user)
      setNote('Saved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card p-5" aria-labelledby="resume-h">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="resume-h" className="text-lg font-bold tracking-tight">
          Your resume
        </h2>
        <div>
          <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,application/pdf" onChange={pick} className="sr-only" tabIndex={-1} aria-label="Upload resume file" />
          <button type="button" className="btn-ghost !px-3 !py-1.5" onClick={() => fileRef.current?.click()}>
            Upload PDF or Word
          </button>
        </div>
      </div>
      <p className="mt-1 text-sm text-gray-600">Answers are written from this text, so keep it current. You can also paste it.</p>
      <textarea className="field mt-3" rows={8} value={text} onChange={(e) => setText(e.target.value.slice(0, 12000))} placeholder="Paste your resume here…" aria-label="Resume text" />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary" onClick={save} disabled={busy || !dirty}>
          {busy ? 'Saving…' : 'Save resume'}
        </button>
        {note && (
          <span role="status" className="text-sm text-brand-800">
            {note}
          </span>
        )}
        {error && (
          <span role="alert" className="text-sm text-red-600">
            {error}
          </span>
        )}
        <span className="ml-auto text-xs text-gray-400">{text.length.toLocaleString()} / 12,000</span>
      </div>
    </section>
  )
}

function NewInterview({ user }: { user: User }) {
  const [role, setRole] = useState('')
  const [company, setCompany] = useState('')
  const [jd, setJd] = useState('')
  const [language, setLanguage] = useState('English')
  const [style, setStyle] = useState<Style>('concise')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function start(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const r = await api.createInterview({ role: role.trim(), company: company.trim(), job_description: jd.trim(), language, style })
      go(`/interview/${r.interview.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start.')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={start} className="card space-y-4 p-5" aria-labelledby="new-h">
      <h2 id="new-h" className="text-lg font-bold tracking-tight">
        Start an interview
      </h2>
      {!user.resume.trim() && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Add your resume first for answers that match your experience.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="role" className="label">
            Role
          </label>
          <input id="role" className="field mt-1" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Laravel developer" maxLength={120} />
        </div>
        <div>
          <label htmlFor="company" className="label">
            Company (optional)
          </label>
          <input id="company" className="field mt-1" value={company} onChange={(e) => setCompany(e.target.value)} maxLength={120} />
        </div>
      </div>
      <div>
        <label htmlFor="jd" className="label">
          Job description (optional)
        </label>
        <textarea id="jd" className="field mt-1" rows={4} value={jd} onChange={(e) => setJd(e.target.value.slice(0, 6000))} placeholder="Paste the job post to get answers that match it." />
      </div>
      <div>
        <label htmlFor="lang" className="label">
          Answer language
        </label>
        <select id="lang" className="field mt-1 sm:max-w-xs" value={language} onChange={(e) => setLanguage(e.target.value)}>
          {LANGUAGES.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </div>
      <fieldset>
        <legend className="label">Answer style</legend>
        <div className="mt-1.5 grid gap-2 sm:grid-cols-4" role="radiogroup">
          {STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={style === s.id}
              onClick={() => setStyle(s.id)}
              className={`rounded-lg border px-3 py-2 text-left transition-colors ${style === s.id ? 'border-brand-700 bg-brand-50' : 'border-gray-300 bg-white hover:border-ink'}`}
            >
              <span className="block text-sm font-semibold">{s.label}</span>
              <span className="block text-xs text-gray-500">{s.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <button type="submit" className="btn-primary" disabled={busy}>
        {busy ? 'Starting…' : 'Start interview'}
      </button>
    </form>
  )
}

function History() {
  const [rows, setRows] = useState<Interview[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .interviews()
      .then((r) => setRows(r.interviews))
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load history.'))
  }, [])

  async function remove(id: number) {
    if (!window.confirm('Delete this interview and all its answers?')) return
    try {
      await api.deleteInterview(id)
      setRows((r) => (r ? r.filter((x) => x.id !== id) : r))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete.')
    }
  }

  return (
    <section className="card p-5" aria-labelledby="hist-h">
      <h2 id="hist-h" className="text-lg font-bold tracking-tight">
        Your interviews
      </h2>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
      {rows === null && !error && <p className="mt-3 text-sm text-gray-500">Loading…</p>}
      {rows?.length === 0 && <p className="mt-3 text-sm text-gray-500">Nothing yet. Start your first interview above.</p>}
      <ul className="mt-3 divide-y divide-gray-100">
        {rows?.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 py-3">
            <a href={`#/interview/${r.id}`} className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold hover:underline">{r.title}</span>
              <span className="block text-xs text-gray-500">
                {new Date(r.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · {r.answers_count ?? 0} answers · {r.language}
              </span>
            </a>
            <button type="button" className="btn-quiet" onClick={() => remove(r.id)} aria-label={`Delete ${r.title}`}>
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function Dashboard({ user, onUser }: Props) {
  const { used, limit } = user.usage
  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">Hi {user.name.split(' ')[0]}</h1>
        <p className="text-sm text-gray-600">
          {user.plan === 'pro' ? 'Pro plan' : 'Free plan'} · {limit === null ? 'unlimited answers' : `${used} of ${limit} answers used today`}
        </p>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <NewInterview user={user} />
          <History />
        </div>
        <ResumeCard user={user} onUser={onUser} />
      </div>
    </div>
  )
}
