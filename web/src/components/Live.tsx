import { useCallback, useEffect, useRef, useState } from 'react'
import { api, streamAnswer, type Interview, type User } from '../lib/api'
import { CONTINUE_MS, isRealSpeech, joinHeard, mergeQuestion, shouldAsk, speechLanguage } from '../lib/format'
import { Listener, canListen, openStream, type Source } from '../lib/listen'
import AnswerView, { type Entry } from './AnswerView'

interface Props {
  id: number
  user: User
  onUser: (u: User) => void
}

/** The answer being written right now. */
interface Running {
  key: string
  question: string
  startedAt: number
  ctl: AbortController
}

export default function Live({ id, user, onUser }: Props) {
  const [interview, setInterview] = useState<Interview | null>(null)
  const [entries, setEntries] = useState<Entry[]>([])
  const [loadError, setLoadError] = useState('')
  const [heard, setHeard] = useState('')
  const [listening, setListening] = useState(false)
  const [source, setSource] = useState<Source>('mic')
  const [auto, setAuto] = useState(true)
  const [notice, setNotice] = useState('')
  const [typed, setTyped] = useState('')

  const heardRef = useRef('')
  const runningRef = useRef<Running | null>(null)
  const userRef = useRef(user)
  const onUserRef = useRef(onUser)
  const autoRef = useRef(true)
  const spokeRef = useRef(false)
  const listener = useRef<Listener | null>(null)
  const chain = useRef<Promise<void>>(Promise.resolve())
  const interviewRef = useRef<Interview | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  autoRef.current = auto
  userRef.current = user
  onUserRef.current = onUser
  interviewRef.current = interview

  useEffect(() => {
    let alive = true
    api
      .interview(id)
      .then((r) => {
        if (!alive) return
        setInterview(r.interview)
        setEntries(r.answers.map((a) => ({ key: `a${a.id}`, question: a.question, text: a.answer })))
      })
      .catch((e) => alive && setLoadError(e?.status === 404 ? 'This interview was not found.' : e instanceof Error ? e.message : 'Could not load it.'))
    return () => {
      alive = false
    }
  }, [id])

  // Stop everything when leaving the page.
  useEffect(
    () => () => {
      listener.current?.stop()
      runningRef.current?.ctl.abort()
    },
    [],
  )

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [entries.length])

  const setHeardBoth = useCallback((v: string) => {
    heardRef.current = v
    setHeard(v)
  }, [])

  /**
   * Starts an answer. A new question stops the answer that is still being written, so the person is never stuck on
   * old text. With "continues" (heard on the microphone), a question that comes right after another one is joined
   * to it, because the interviewer may have only paused in the middle of a sentence.
   */
  const ask = useCallback(
    async (raw: string, opts: { continues?: boolean } = {}) => {
      let question = raw.trim()
      if (question.length < 3) return
      const prev = runningRef.current
      const drop: string[] = []
      if (prev) {
        prev.ctl.abort()
        if (opts.continues && Date.now() - prev.startedAt < CONTINUE_MS) {
          question = mergeQuestion(prev.question, question)
          drop.push(prev.key)
        }
      }
      const key = `n${Date.now()}`
      const ctl = new AbortController()
      runningRef.current = { key, question, startedAt: Date.now(), ctl }
      setNotice('')
      setEntries((list) => [
        ...list.filter((x) => !drop.includes(x.key)).map((x) => (x.streaming ? { ...x, streaming: false, interrupted: true } : x)),
        { key, question, text: '', streaming: true },
      ])
      const patch = (p: (x: Entry) => Partial<Entry>) => setEntries((list) => list.map((x) => (x.key === key ? { ...x, ...p(x) } : x)))
      try {
        const r = await streamAnswer(id, question, (piece) => patch((x) => ({ text: x.text + piece })), ctl.signal)
        if (r.skipped) {
          // It was not a question (noise, "sorry", small talk). Show nothing.
          setEntries((list) => list.filter((x) => x.key !== key))
        } else {
          patch(() => ({ streaming: false }))
          if (r.usage) onUserRef.current({ ...userRef.current, usage: r.usage })
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return
        const message = err instanceof Error ? err.message : 'Something went wrong.'
        patch(() => ({ streaming: false, error: message }))
      } finally {
        if (runningRef.current?.key === key) {
          runningRef.current = null
        }
      }
    },
    [id],
  )

  /** A pause right after speech means the question is finished. */
  const finishQuestion = useCallback(() => {
    if (spokeRef.current && autoRef.current && heardRef.current.trim()) {
      const q = heardRef.current
      setHeardBoth('')
      // Noise and one-word replies are not worth an answer.
      if (shouldAsk(q)) void ask(q, { continues: true })
    }
    spokeRef.current = false
  }, [ask, setHeardBoth])

  /** One spoken clip: turn it into text, one at a time and in order. */
  const onClip = useCallback(
    (blob: Blob) => {
      chain.current = chain.current.then(async () => {
        try {
          const { text } = await api.transcribe(blob, speechLanguage(interviewRef.current?.language ?? 'English'))
          setNotice('')
          // The speech model sometimes "hears" filler words in near silence.
          if (isRealSpeech(text)) {
            setHeardBoth(joinHeard(heardRef.current, text))
            spokeRef.current = true
          } else {
            finishQuestion()
          }
        } catch (err) {
          setNotice(err instanceof Error ? err.message : 'Could not hear that.')
        }
      })
    },
    [finishQuestion, setHeardBoth],
  )

  const onQuiet = useCallback(() => {
    chain.current = chain.current.then(() => finishQuestion())
  }, [finishQuestion])

  async function startListening() {
    setNotice('')
    try {
      const stream = await openStream(source)
      const l = new Listener(stream, onClip, onQuiet, () => setListening(false))
      listener.current = l
      spokeRef.current = false
      await l.start()
      setListening(true)
    } catch (err) {
      const denied = err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'SecurityError')
      setNotice(denied ? 'The browser did not allow audio. Allow it in the address bar and try again.' : err instanceof Error ? err.message : 'Could not start listening.')
    }
  }

  function stopListening() {
    listener.current?.stop()
    listener.current = null
    setListening(false)
  }

  function submitTyped() {
    const q = typed.trim()
    if (!q) return
    setTyped('')
    void ask(q)
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <p role="alert" className="text-sm text-red-700">
          {loadError}
        </p>
        <a href="#/app" className="btn-ghost mt-4">
          Back to dashboard
        </a>
      </div>
    )
  }
  if (!interview) return <p className="px-4 py-12 text-center text-sm text-gray-500">Loading…</p>

  const { used, limit } = user.usage
  const capable = canListen()

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <a href="#/app" className="text-sm font-semibold text-brand-700 hover:underline">
            ← Dashboard
          </a>
          <h1 className="truncate text-xl font-bold tracking-tight">{interview.title}</h1>
        </div>
        <p className="text-sm text-gray-600">
          {interview.language} · {interview.style} · {limit === null ? 'unlimited' : `${used}/${limit} today`}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <section className="card p-4" aria-label="Listen">
            <h2 className="text-base font-bold">Listen to the question</h2>
            <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Audio source">
              {(
                [
                  ['mic', 'Microphone'],
                  ['tab', 'Meeting tab'],
                ] as const
              ).map(([id2, label]) => (
                <button
                  key={id2}
                  type="button"
                  role="radio"
                  aria-checked={source === id2}
                  disabled={listening}
                  onClick={() => setSource(id2)}
                  className={`rounded-lg border px-3 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${source === id2 ? 'border-brand-700 bg-brand-50' : 'border-gray-300 bg-white hover:border-ink'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-gray-500">{source === 'tab' ? 'Pick the meeting tab and tick "Share tab audio". Only the other side is heard.' : 'Place the microphone near the speaker or use headphones with a mic.'}</p>

            {capable ? (
              listening ? (
                <button type="button" className="btn mt-3 w-full bg-red-600 text-white hover:bg-red-700" onClick={stopListening}>
                  <span className="h-2 w-2 animate-pulse rounded-full bg-white" /> Stop listening
                </button>
              ) : (
                <button type="button" className="btn-primary mt-3 w-full" onClick={startListening}>
                  Start listening
                </button>
              )
            ) : (
              <p className="mt-3 text-sm text-amber-800">This browser cannot record audio. Type the question instead.</p>
            )}

            <label className="mt-3 flex cursor-pointer items-start gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-gray-300 accent-brand-700" />
              <span>Answer automatically when the speaker pauses</span>
            </label>
            {notice && (
              <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {notice}
              </p>
            )}
          </section>

          <section className="card p-4" aria-label="What was heard">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Heard so far</h2>
              {listening && <span className="chip bg-brand-100 text-brand-800">Listening</span>}
            </div>
            <textarea className="field mt-2" rows={3} value={heard} onChange={(e) => setHeardBoth(e.target.value)} placeholder="The question appears here. You can edit it." aria-label="Heard text" />
            <button type="button" className="btn-primary mt-2 w-full" disabled={heard.trim().length < 3} onClick={() => { const q = heard; setHeardBoth(''); void ask(q) }}>
              Get answer
            </button>
          </section>
        </aside>

        <section className="min-w-0" aria-label="Answers">
          <div className="space-y-4">
            {entries.length === 0 && (
              <div className="card p-6 text-center text-sm text-gray-600">
                Start listening, or type a question below. Answers show up here and are saved.
              </div>
            )}
            {entries.map((e) => (
              <AnswerView key={e.key} entry={e} />
            ))}
            <div ref={endRef} />
          </div>

          <div className="sticky bottom-0 -mx-1 mt-4 bg-gray-50/95 px-1 pb-3 pt-2 backdrop-blur">
            <div className="flex items-end gap-2 rounded-2xl border border-gray-300 bg-white py-1.5 pl-4 pr-1.5 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-600/20">
              <label htmlFor="typed" className="sr-only">
                Type a question
              </label>
              <textarea
                id="typed"
                rows={1}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    submitTyped()
                  }
                }}
                placeholder="Or type the question here"
                className="max-h-[120px] min-h-[36px] flex-1 resize-none self-center bg-transparent py-1.5 text-sm leading-snug placeholder:text-gray-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={submitTyped}
                disabled={typed.trim().length < 3}
                aria-label="Get answer"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M12 19V5M5 12l7-7 7 7" />
                </svg>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
