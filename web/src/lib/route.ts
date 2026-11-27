import { useEffect, useState } from 'react'

export type Route = { name: 'home' } | { name: 'auth'; mode: 'login' | 'register' } | { name: 'dashboard' } | { name: 'live'; id: number }

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '') || '/'
  if (path === '/login') return { name: 'auth', mode: 'login' }
  if (path === '/register') return { name: 'auth', mode: 'register' }
  if (path === '/app') return { name: 'dashboard' }
  const m = path.match(/^\/interview\/(\d+)$/)
  if (m) return { name: 'live', id: Number(m[1]) }
  return { name: 'home' }
}

export function go(path: string): void {
  window.location.hash = path
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash))
  useEffect(() => {
    const on = () => {
      setRoute(parseRoute(window.location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
