import { readStorage, writeStorage } from './storage'

export interface Usage {
  used: number
  limit: number | null
}

export interface User {
  id: number
  name: string
  email: string
  plan: string
  resume: string
  usage: Usage
}

export type Style = 'concise' | 'detailed' | 'star' | 'bullets'

export interface Interview {
  id: number
  title: string
  role: string | null
  company: string | null
  job_description: string | null
  language: string
  style: Style
  created_at: string
  answers_count?: number
}

export interface AnswerRow {
  id: number
  question: string
  answer: string
  created_at: string
}

const TOKEN_KEY = 'whisper-token'

export const getToken = (): string | null => readStorage(TOKEN_KEY)
export const setToken = (t: string | null): void => writeStorage(TOKEN_KEY, t)

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/** Turns a failed response into the message a person should see. */
async function failure(res: Response): Promise<ApiError> {
  let message = ''
  try {
    const body = await res.json()
    const first = body?.errors ? (Object.values(body.errors)[0] as string[] | undefined)?.[0] : undefined
    message = first || body?.message || ''
  } catch {
    /* not JSON */
  }
  if (!message) {
    message = res.status === 429 ? 'Too many requests. Please wait a moment.' : res.status >= 500 ? 'The server had a problem. Please try again.' : 'Something went wrong.'
  }
  return new ApiError(message, res.status)
}

async function request<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  let body = init.body
  if (init.json !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(init.json)
  }
  let res: Response
  try {
    res = await fetch(`/api${path}`, { ...init, headers, body })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError('Cannot reach the server. Check your internet connection.', 0)
  }
  if (!res.ok) throw await failure(res)
  return (await res.json()) as T
}

interface AuthResult {
  token: string
  user: User
}

export const api = {
  register: (name: string, email: string, password: string) => request<AuthResult>('/register', { method: 'POST', json: { name, email, password } }),
  login: (email: string, password: string) => request<AuthResult>('/login', { method: 'POST', json: { email, password } }),
  logout: () => request<{ ok: boolean }>('/logout', { method: 'POST' }),
  me: () => request<{ user: User }>('/me'),
  saveProfile: (patch: { name?: string; resume?: string }) => request<{ user: User }>('/me', { method: 'PATCH', json: patch }),
  interviews: () => request<{ interviews: Interview[] }>('/interviews'),
  createInterview: (data: Partial<Pick<Interview, 'title' | 'role' | 'company' | 'job_description' | 'language' | 'style'>>) =>
    request<{ interview: Interview }>('/interviews', { method: 'POST', json: data }),
  interview: (id: number) => request<{ interview: Interview; answers: AnswerRow[] }>(`/interviews/${id}`),
  deleteInterview: (id: number) => request<{ ok: boolean }>(`/interviews/${id}`, { method: 'DELETE' }),
  transcribe: (audio: Blob, language?: string, signal?: AbortSignal) => {
    const form = new FormData()
    form.append('audio', audio, audio.type.includes('mp4') ? 'audio.mp4' : 'audio.webm')
    if (language) form.append('language', language)
    return request<{ text: string }>('/transcribe', { method: 'POST', body: form, signal })
  },
}

/** Reads server-sent events from a response body and calls `onEvent` with each JSON payload. */
export async function readEvents(res: Response, onEvent: (data: Record<string, unknown>) => void): Promise<void> {
  if (!res.body) throw new ApiError('The answer could not be read.', res.status)
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let end: number
    while ((end = buffer.indexOf('\n\n')) !== -1) {
      const block = buffer.slice(0, end)
      buffer = buffer.slice(end + 2)
      const line = block.split('\n').find((l) => l.startsWith('data:'))
      if (!line) continue
      try {
        onEvent(JSON.parse(line.slice(5).trim()))
      } catch {
        /* ignore a broken event */
      }
    }
  }
}

export interface AnswerResult {
  usage: Usage | null
  /** True when the server decided what was heard was not a question, so there is no answer. */
  skipped: boolean
}

/** Asks for an answer and streams it, piece by piece. Resolves with the new usage numbers. */
export async function streamAnswer(interviewId: number, question: string, onText: (piece: string) => void, signal?: AbortSignal): Promise<AnswerResult> {
  const headers: Record<string, string> = { Accept: 'text/event-stream', 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  let res: Response
  try {
    res = await fetch(`/api/interviews/${interviewId}/answers`, { method: 'POST', headers, body: JSON.stringify({ question }), signal })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError('Cannot reach the server. Check your internet connection.', 0)
  }
  if (!res.ok) throw await failure(res)
  let usage: Usage | null = null
  let skipped = false
  let error = ''
  await readEvents(res, (d) => {
    if (typeof d.t === 'string') onText(d.t)
    else if (typeof d.error === 'string') error = d.error
    else if (d.skip) skipped = true
    else if (d.done) usage = { used: Number(d.used), limit: d.limit === null ? null : Number(d.limit) }
  })
  if (error) throw new ApiError(error, 502)
  return { usage, skipped }
}
