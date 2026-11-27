import type { User } from '../lib/api'

interface Props {
  user: User | null
  onSignOut: () => void
}

export default function Header({ user, onSignOut }: Props) {
  return (
    <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <a href={user ? '#/app' : '#/'} aria-label="Whisper home" className="flex items-center">
          <img src={`${import.meta.env.BASE_URL}brand/whisper-logo.svg`} alt="Whisper" className="h-8 w-auto" />
        </a>
        <nav className="flex items-center gap-2">
          {user ? (
            <>
              <span className="hidden text-sm text-gray-600 sm:inline">{user.name}</span>
              <button type="button" className="btn-ghost !px-3 !py-1.5" onClick={onSignOut}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <a href="#/login" className="btn-quiet !text-sm">
                Sign in
              </a>
              <a href="#/register" className="btn-primary !px-3.5 !py-1.5">
                Get started
              </a>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
