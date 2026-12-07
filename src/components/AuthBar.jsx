import { useEffect, useState } from 'react'

const emptySignup = { name: '', email: '', password: '' }
const emptySignin = { email: '', password: '' }
const emptyForgot = { email: '' }
const emptyReset = { password: '', confirm: '' }

function readResetTokenFromUrl() {
  try {
    return new URLSearchParams(window.location.search).get('reset_token') || ''
  } catch {
    return ''
  }
}

function clearResetTokenFromUrl() {
  try {
    const url = new URL(window.location.href)
    if (!url.searchParams.has('reset_token')) return
    url.searchParams.delete('reset_token')
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
  } catch {
    // ignore
  }
}

export default function AuthBar({
  user,
  authReady,
  authError,
  authNotice,
  onSignUp,
  onSignIn,
  onForgotPassword,
  onResetPassword,
  onSignOut,
}) {
  const [mode, setMode] = useState(() => (readResetTokenFromUrl() ? 'reset' : 'signin'))
  const [signup, setSignup] = useState(emptySignup)
  const [signin, setSignin] = useState(emptySignin)
  const [forgot, setForgot] = useState(emptyForgot)
  const [reset, setReset] = useState(emptyReset)
  const [resetToken, setResetToken] = useState(() => readResetTokenFromUrl())
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState('')

  useEffect(() => {
    const token = readResetTokenFromUrl()
    if (!token) return undefined
    setResetToken(token)
    setMode('reset')
    return undefined
  }, [])

  async function submit(event) {
    event.preventDefault()
    setLocalError('')
    setBusy(true)
    try {
      if (mode === 'signup') {
        await onSignUp(signup)
      } else if (mode === 'forgot') {
        await onForgotPassword(forgot)
      } else if (mode === 'reset') {
        if (reset.password !== reset.confirm) {
          setLocalError('Passwords do not match')
          return
        }
        if (!resetToken) {
          setLocalError('Reset link is missing or invalid')
          return
        }
        await onResetPassword({ token: resetToken, password: reset.password })
        clearResetTokenFromUrl()
        setResetToken('')
        setReset(emptyReset)
      } else {
        await onSignIn(signin)
      }
    } finally {
      setBusy(false)
    }
  }

  function switchMode(next) {
    setLocalError('')
    setMode(next)
  }

  const heading =
    mode === 'signup'
      ? 'Create account'
      : mode === 'forgot'
        ? 'Send reset link'
        : mode === 'reset'
          ? 'Choose new password'
          : 'Sign in'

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
          {mode === 'signin' || mode === 'signup' ? (
            <div className="auth-mode-tabs" role="tablist" aria-label="Auth mode">
              <button
                type="button"
                role="tab"
                className={mode === 'signin' ? 'on' : ''}
                aria-selected={mode === 'signin'}
                onClick={() => switchMode('signin')}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                className={mode === 'signup' ? 'on' : ''}
                aria-selected={mode === 'signup'}
                onClick={() => switchMode('signup')}
              >
                Sign up
              </button>
            </div>
          ) : (
            <div className="auth-mode-tabs" role="tablist" aria-label="Password recovery">
              <button type="button" role="tab" className="on" aria-selected>
                {mode === 'forgot' ? 'Forgot password' : 'Reset password'}
              </button>
              <button type="button" role="tab" onClick={() => switchMode('signin')}>
                Back to sign in
              </button>
            </div>
          )}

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

            {mode === 'signup' || mode === 'signin' || mode === 'forgot' ? (
              <label>
                <span>Email</span>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  value={
                    mode === 'signup' ? signup.email : mode === 'forgot' ? forgot.email : signin.email
                  }
                  onChange={(event) => {
                    const value = event.target.value
                    if (mode === 'signup') setSignup((current) => ({ ...current, email: value }))
                    else if (mode === 'forgot') setForgot((current) => ({ ...current, email: value }))
                    else setSignin((current) => ({ ...current, email: value }))
                  }}
                />
              </label>
            ) : null}

            {mode === 'signup' || mode === 'signin' ? (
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
            ) : null}

            {mode === 'reset' ? (
              <>
                <label>
                  <span>New password</span>
                  <input
                    type="password"
                    name="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={reset.password}
                    onChange={(event) =>
                      setReset((current) => ({ ...current, password: event.target.value }))
                    }
                  />
                </label>
                <label>
                  <span>Confirm password</span>
                  <input
                    type="password"
                    name="confirm"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={reset.confirm}
                    onChange={(event) =>
                      setReset((current) => ({ ...current, confirm: event.target.value }))
                    }
                  />
                </label>
              </>
            ) : null}

            <button type="submit" className="primary" disabled={busy}>
              {busy ? 'Please wait…' : heading}
            </button>
          </form>

          {mode === 'signin' ? (
            <button type="button" className="auth-link" onClick={() => switchMode('forgot')}>
              Forgot password?
            </button>
          ) : null}
        </div>
      )}
      {!authReady && user ? <span className="auth-status">Syncing…</span> : null}
      {authNotice ? <p className="auth-notice">{authNotice}</p> : null}
      {localError || authError ? <p className="auth-warning">{localError || authError}</p> : null}
    </div>
  )
}
