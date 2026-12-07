import { useState } from 'react'

const emptySignup = { name: '', email: '', password: '' }
const emptySignin = { email: '', password: '' }

export default function AuthBar({ user, authReady, authError, onSignUp, onSignIn, onSignOut }) {
  const [mode, setMode] = useState('signin')
  const [signup, setSignup] = useState(emptySignup)
  const [signin, setSignin] = useState(emptySignin)
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    try {
      if (mode === 'signup') await onSignUp(signup)
      else await onSignIn(signin)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-bar">
      {user ? (
        <div className="auth-user">
          <div>
            <strong>{user.name || user.email}</strong>
            <span>Synced with Inkline API</span>
          </div>
          <button type="button" className="ghost" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      ) : (
        <div className="auth-forms">
          <div className="auth-mode-tabs" role="tablist" aria-label="Auth mode">
            <button
              type="button"
              role="tab"
              className={mode === 'signin' ? 'on' : ''}
              aria-selected={mode === 'signin'}
              onClick={() => setMode('signin')}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              className={mode === 'signup' ? 'on' : ''}
              aria-selected={mode === 'signup'}
              onClick={() => setMode('signup')}
            >
              Sign up
            </button>
          </div>

          <form className="auth-form" onSubmit={submit}>
            {mode === 'signup' ? (
              <label>
                <span>Name</span>
                <input
                  name="name"
                  autoComplete="name"
                  required
                  value={signup.name}
                  onChange={(event) => setSignup((current) => ({ ...current, name: event.target.value }))}
                />
              </label>
            ) : null}
            <label>
              <span>Email</span>
              <input
                type="email"
                name="email"
                autoComplete="email"
                required
                value={mode === 'signup' ? signup.email : signin.email}
                onChange={(event) => {
                  const value = event.target.value
                  if (mode === 'signup') setSignup((current) => ({ ...current, email: value }))
                  else setSignin((current) => ({ ...current, email: value }))
                }}
              />
            </label>
            <label>
              <span>Password</span>
              <input
                type="password"
                name="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                required
                minLength={8}
                value={mode === 'signup' ? signup.password : signin.password}
                onChange={(event) => {
                  const value = event.target.value
                  if (mode === 'signup') setSignup((current) => ({ ...current, password: value }))
                  else setSignin((current) => ({ ...current, password: value }))
                }}
              />
            </label>
            <button type="submit" className="primary" disabled={busy}>
              {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}
            </button>
          </form>
        </div>
      )}
      {!authReady && user ? <span className="auth-status">Syncing…</span> : null}
      {authError ? <p className="auth-warning">{authError}</p> : null}
    </div>
  )
}
