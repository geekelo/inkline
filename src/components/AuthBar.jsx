import { GoogleLogin } from '@react-oauth/google'

export default function AuthBar({ user, authReady, authError, onCredential, onSignOut }) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

  return (
    <div className="auth-bar">
      {user ? (
        <div className="auth-user">
          {user.avatarUrl ? <img src={user.avatarUrl} alt="" className="auth-avatar" /> : null}
          <div>
            <strong>{user.name || user.email}</strong>
            <span>Synced with Inkline API</span>
          </div>
          <button type="button" className="ghost" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      ) : (
        <div className="auth-guest">
          <p>Sign in with Google to sync pages, to-dos, and streaks to the API.</p>
          {clientId ? (
            <GoogleLogin
              onSuccess={(response) => onCredential(response.credential)}
              onError={() => onCredential(null, 'Google sign-in failed')}
              useOneTap={false}
              theme="filled_black"
              shape="pill"
              text="signin_with"
            />
          ) : (
            <p className="auth-warning">Set `VITE_GOOGLE_CLIENT_ID` in `.env` to enable Google sign-in.</p>
          )}
        </div>
      )}
      {!authReady && user ? <span className="auth-status">Syncing…</span> : null}
      {authError ? <p className="auth-warning">{authError}</p> : null}
    </div>
  )
}
