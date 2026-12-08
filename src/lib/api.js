const DEFAULT_API_URL = 'https://inkline-api-geekelo.fly.dev'

// In dev, call same-origin /api and let Vite proxy to VITE_API_URL (avoids CORS / cold-start flakes).
const API_URL = import.meta.env.DEV
  ? ''
  : (import.meta.env.VITE_API_URL || DEFAULT_API_URL).replace(/\/$/, '')
const TOKEN_KEY = 'inkline.auth.token'
const USER_KEY = 'inkline.auth.user'

export function getApiUrl() {
  return API_URL || (import.meta.env.VITE_API_URL || DEFAULT_API_URL).replace(/\/$/, '')
}

export function getStoredAuth() {
  try {
    const token = localStorage.getItem(TOKEN_KEY)
    const user = JSON.parse(localStorage.getItem(USER_KEY) || 'null')
    return token && user ? { token, user } : null
  } catch {
    return null
  }
}

export function storeAuth(token, user) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

async function request(path, { method = 'GET', token, body } = {}, attempt = 1) {
  let response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch (error) {
    // Fly machines can sleep; one retry usually clears a cold-start "Failed to fetch".
    if (attempt < 2) {
      await new Promise((resolve) => setTimeout(resolve, 1200))
      return request(path, { method, token, body }, attempt + 1)
    }
    throw new Error(
      error?.message === 'Failed to fetch'
        ? 'Cannot reach the API. Check your connection and try again.'
        : error.message || 'Network error',
    )
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message = Array.isArray(data.error)
      ? data.error.join(', ')
      : data.error || `Request failed (${response.status})`
    throw new Error(message)
  }
  return data
}

export function signUp({ name, email, password }) {
  return request('/api/v1/auth/signup', {
    method: 'POST',
    body: { name, email, password },
  })
}

export function signIn({ email, password }) {
  return request('/api/v1/auth/signin', {
    method: 'POST',
    body: { email, password },
  })
}

export function forgotPassword({ email }) {
  return request('/api/v1/auth/forgot_password', {
    method: 'POST',
    body: { email },
  })
}

export function resetPassword({ token, password }) {
  return request('/api/v1/auth/reset_password', {
    method: 'POST',
    body: { token, password },
  })
}

export function fetchBootstrap(token) {
  return request('/api/v1/bootstrap', { token })
}

export function syncPages(token, pages) {
  return request('/api/v1/pages', {
    method: 'PUT',
    token,
    body: { pages },
  })
}

export function syncHabits(token, habits) {
  return request('/api/v1/habits', {
    method: 'PUT',
    token,
    body: { habits },
  })
}

export function syncLibrary(token, library) {
  return request('/api/v1/library', {
    method: 'PUT',
    token,
    body: { library },
  })
}

export function syncExpenses(token, expenses) {
  return request('/api/v1/expenses', {
    method: 'PUT',
    token,
    body: { expenses },
  })
}

export function syncPrayers(token, prayers) {
  return request('/api/v1/prayers', {
    method: 'PUT',
    token,
    body: { prayers },
  })
}
