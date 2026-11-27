import { useState } from 'react'
import { api, type User } from '../lib/api'

interface Props {
  mode: 'login' | 'register'
  onDone: (token: string, user: User) => void
}

export default function Auth({ mode, onDone }: Props) {
  const register = mode === 'register'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const r = register ? await api.register(name.trim(), email.trim(), password) : await api.login(email.trim(), password)
      onDone(r.token, r.user)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <form onSubmit={submit} className="card space-y-4 p-6">
        <h1 className="text-2xl font-bold tracking-tight">{register ? 'Create your account' : 'Welcome back'}</h1>
        {register && (
          <div>
            <label htmlFor="name" className="label">
              Name
            </label>
            <input id="name" className="field mt-1" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required maxLength={80} />
          </div>
        )}
        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input id="email" type="email" className="field mt-1" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </div>
        <div>
          <label htmlFor="password" className="label">
            Password
          </label>
          <input
            id="password"
            type="password"
            className="field mt-1"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={register ? 'new-password' : 'current-password'}
            required
            minLength={register ? 8 : undefined}
          />
          {register && <p className="mt-1 text-xs text-gray-500">At least 8 characters.</p>}
        </div>
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
        </button>
        <p className="text-center text-sm text-gray-600">
          {register ? (
            <>
              Already have an account?{' '}
              <a href="#/login" className="font-semibold text-brand-700 hover:underline">
                Sign in
              </a>
            </>
          ) : (
            <>
              New here?{' '}
              <a href="#/register" className="font-semibold text-brand-700 hover:underline">
                Create an account
              </a>
            </>
          )}
        </p>
      </form>
    </div>
  )
}
