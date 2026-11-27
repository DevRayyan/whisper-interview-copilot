import { useState } from 'react'
import { parseLines, splitBlocks } from '../lib/format'

export interface Entry {
  key: string
  question: string
  text: string
  streaming?: boolean
  /** Stopped because a new question came in while this one was still being written. */
  interrupted?: boolean
  error?: string
}

/** Shows **bold** and `code` from the answer without needing a markdown library. */
function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g)
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('**') && p.endsWith('**') && p.length > 4 ? (
          <strong key={i}>{p.slice(2, -2)}</strong>
        ) : p.startsWith('`') && p.endsWith('`') && p.length > 2 ? (
          <code key={i} className="rounded bg-gray-100 px-1 py-0.5 text-[13px]">
            {p.slice(1, -1)}
          </code>
        ) : (
          p
        ),
      )}
    </>
  )
}

export default function AnswerView({ entry }: { entry: Entry }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(entry.text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard blocked: the text can still be selected by hand */
    }
  }

  return (
    <article className="card p-4 sm:p-5">
      <p className="label">Question</p>
      <p className="mt-1 text-sm font-semibold">{entry.question}</p>
      <div className="mt-4 flex items-center justify-between">
        <p className="label text-brand-700">Answer</p>
        {entry.text && !entry.streaming && (
          <button type="button" className="btn-quiet" onClick={copy}>
            {copied ? 'Copied' : 'Copy'}
          </button>
        )}
      </div>
      {entry.error ? (
        <p role="alert" className="mt-1 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {entry.error}
        </p>
      ) : (
        <div className="mt-1 space-y-3 text-[15px] leading-relaxed" aria-live={entry.streaming ? 'polite' : 'off'}>
          {splitBlocks(entry.text).map((b, i) =>
            b.type === 'code' ? (
              <pre key={i} className="overflow-x-auto rounded-lg bg-ink px-3.5 py-3 text-[13px] leading-relaxed text-gray-100">
                <code>{b.content}</code>
              </pre>
            ) : (
              <div key={i} className="space-y-1.5">
                {parseLines(b.content).map((l, j) =>
                  l.kind === 'list' ? (
                    <ul key={j} className="list-disc space-y-1 pl-5 marker:text-brand-700">
                      {l.items.map((item, k) => (
                        <li key={k}>
                          <Inline text={item} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p key={j}>
                      <Inline text={l.text} />
                    </p>
                  ),
                )}
              </div>
            ),
          )}
          {entry.interrupted && <p className="text-xs font-semibold text-amber-700">Stopped because a new question came in.</p>}
          {entry.streaming && !entry.text && <span className="text-sm text-gray-500">Writing your answer…</span>}
        </div>
      )}
    </article>
  )
}
