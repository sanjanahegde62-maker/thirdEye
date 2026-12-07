const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim() ?? ''

/** The configured API base URL, with trailing slashes removed. */
export const API_BASE_URL = configuredBaseUrl.replace(/\/+$/, '')

/** HTTP error returned by the shared API request helper. */
export class ApiError extends Error {
  constructor(message, { status, data } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

/** Network-level error (no HTTP response received). */
export class NetworkError extends Error {
  constructor(cause) {
    super(
      'Unable to reach the backend server. If the server is starting up, please wait a few seconds and try again.'
    )
    this.name = 'NetworkError'
    this.cause = cause
  }
}

function buildUrl(path) {
  if (typeof path !== 'string' || path.length === 0) {
    throw new TypeError('An API path or URL is required.')
  }

  if (/^https?:\/\//i.test(path)) return path
  if (!API_BASE_URL) return path

  return `${API_BASE_URL}/${path.replace(/^\/+/, '')}`
}

// ── In-memory CSRF token cache ─────────────────────────────────────────────────

let cachedCsrfToken = null
let csrfFetchPromise = null

function getCookie(name) {
  if (typeof document === 'undefined') return null
  const value = `; ${document.cookie}`
  const parts = value.split(`; ${name}=`)
  if (parts.length === 2) return parts.pop().split(';').shift()
  return null
}

/**
 * Fetches a fresh CSRF token from the backend /api/auth/csrf endpoint.
 * Coalesces concurrent calls so only one network request is made.
 */
export async function refreshCsrfToken() {
  if (csrfFetchPromise) return csrfFetchPromise

  csrfFetchPromise = (async () => {
    try {
      const res = await fetch(buildUrl('/api/auth/csrf'), {
        method: 'GET',
        headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        credentials: 'include',
      })
      if (res.ok) {
        const data = await res.json()
        if (data?.token) {
          cachedCsrfToken = data.token
          return cachedCsrfToken
        }
      }
    } catch {
      // Best-effort; cookie fallback might still work
    } finally {
      csrfFetchPromise = null
    }

    // Fallback: check document.cookie (same-origin / dev proxy)
    const cookieToken = getCookie('XSRF-TOKEN')
    if (cookieToken) {
      cachedCsrfToken = decodeURIComponent(cookieToken)
    }
    return cachedCsrfToken
  })()

  return csrfFetchPromise
}

export function getCsrfToken() {
  if (cachedCsrfToken) return cachedCsrfToken
  const cookieVal = getCookie('XSRF-TOKEN')
  if (cookieVal) {
    cachedCsrfToken = decodeURIComponent(cookieVal)
    return cachedCsrfToken
  }
  return null
}

/**
 * Send a request to a caller-supplied path.
 *
 * credentials: 'include' is required for session-based auth so the browser
 * sends the JSESSIONID cookie with cross-origin requests to the Spring backend.
 *
 * Automatically includes X-Requested-With and anti-CSRF token headers on state-changing requests.
 *
 * Throws:
 *  - NetworkError  if the request could not reach the server at all
 *  - ApiError      if the server returned a non-2xx status
 */
export async function apiRequest(path, options = {}, isRetry = false) {
  const { headers: suppliedHeaders, body, method = 'GET', ...requestOptions } = options
  const upperMethod = method.toUpperCase()
  const isMutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(upperMethod)

  const headers = new Headers(suppliedHeaders)
  headers.set('Accept', headers.get('Accept') ?? 'application/json')
  headers.set('X-Requested-With', 'XMLHttpRequest')

  // Attach CSRF token on state-changing requests (except unauthenticated onboarding if exempt)
  if (isMutating && !headers.has('X-XSRF-TOKEN') && !headers.has('X-CSRF-TOKEN')) {
    let token = getCsrfToken()
    if (!token && path !== '/api/auth/login' && path !== '/api/auth/register') {
      token = await refreshCsrfToken()
    }
    if (token) {
      headers.set('X-XSRF-TOKEN', token)
      headers.set('X-CSRF-TOKEN', token)
    }
  }

  let requestBody = body
  const canSerializeBody =
    body != null &&
    typeof body === 'object' &&
    !(body instanceof FormData) &&
    !(body instanceof Blob) &&
    !(body instanceof ArrayBuffer)

  if (canSerializeBody) {
    requestBody = JSON.stringify(body)
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  }

  let response
  const fetchOptions = {
    ...requestOptions,
    method: upperMethod,
    headers,
    credentials: 'include',
    ...(requestBody === undefined ? {} : { body: requestBody }),
  }
  try {
    response = await fetch(buildUrl(path), fetchOptions)
  } catch (fetchError) {
    // If cross-origin direct call to Render fails (e.g. ISP/extension block or cold-start),
    // fall back to same-origin /api proxy when hosted on Vercel.
    if (API_BASE_URL && typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app')) {
      try {
        response = await fetch(path, fetchOptions)
      } catch {
        throw new NetworkError(fetchError)
      }
    } else {
      throw new NetworkError(fetchError)
    }
  }

  // If a mutating request failed with 403 (e.g. CSRF token mismatch or expired),
  // refresh token and retry once.
  if (response.status === 403 && isMutating && !isRetry && path !== '/api/auth/login') {
    cachedCsrfToken = null
    const freshToken = await refreshCsrfToken()
    if (freshToken) {
      return apiRequest(path, options, true)
    }
  }

  if (response.status === 401 || path === '/api/auth/logout') {
    cachedCsrfToken = null
  }

  if (response.status === 204) return null

  const contentType = response.headers.get('content-type') ?? ''
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text()

  if (!response.ok) {
    const rawText = typeof data === 'string' && !data.trim().startsWith('<') ? data.trim() : ''
    const message =
      (data && typeof data === 'object' && (data.message || data.error)) ||
      rawText ||
      `API request failed with status ${response.status}`
    throw new ApiError(message, { status: response.status, data })
  }

  return data
}
