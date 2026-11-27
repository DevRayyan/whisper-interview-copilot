import { useCallback, useEffect, useState } from 'react'
import Auth from './components/Auth'
import Dashboard from './components/Dashboard'
import Header from './components/Header'
import Home from './components/Home'
import Live from './components/Live'
import { api, getToken, setToken, type User } from './lib/api'
import { go, useRoute } from './lib/route'

export default function App() {
  const route = useRoute()
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(() => Boolean(getToken()))

  // Restore the session if a token was saved.
  useEffect(() => {
    if (!getToken()) return
    api
      .me()
      .then((r) => setUser(r.user))
      .catch((e) => {
        // Only a rejected token logs the person out. A network problem keeps it.
        if (e?.status === 401) setToken(null)
      })
      .finally(() => setChecking(false))
  }, [])

  const signedIn = useCallback((token: string, u: User) => {
    setToken(token)
    setUser(u)
    go('/app')
  }, [])

  const signOut = useCallback(() => {
    void api.logout().catch(() => undefined)
    setToken(null)
    setUser(null)
    go('/')
  }, [])

  // Pages that need an account send visitors to the sign-in page.
  useEffect(() => {
    if (checking) return
    if (!user && (route.name === 'dashboard' || route.name === 'live')) go('/login')
    if (user && route.name === 'auth') go('/app')
  }, [route, user, checking])

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-gray-500" role="status">
        Loading…
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={user} onSignOut={signOut} />
      <main className="flex-1">
        {route.name === 'home' && <Home signedIn={Boolean(user)} />}
        {route.name === 'auth' && !user && <Auth mode={route.mode} onDone={signedIn} />}
        {route.name === 'dashboard' && user && <Dashboard user={user} onUser={setUser} />}
        {route.name === 'live' && user && <Live key={route.id} id={route.id} user={user} onUser={setUser} />}
      </main>
      <footer className="border-t border-gray-200 bg-white py-5 text-center text-xs text-gray-500">
        Whisper is a practice and preparation tool. Follow the rules of the company you are interviewing with.
      </footer>
    </div>
  )
}
