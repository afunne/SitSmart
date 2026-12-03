import { clearSession, getSession } from '../auth/session.ts'
import type { Check } from './checks.ts'

export class ApiError extends Error {
  readonly status: number
  /** Parsed JSON error body (usually ProblemDetails, possibly with extra fields), if there was one. */
  readonly body: unknown

  constructor(status: number, message: string, body?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

/** A successful answer whose body isn't what it should be: not JSON, or it failed its check. */
export class InvalidResponseError extends Error {
  constructor(path: string) {
    super(`Invalid response from ${path}`)
    this.name = 'InvalidResponseError'
  }
}

export interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  /** Sent as JSON. */
  body?: unknown
  /** Don't send the saved token (used by login). */
  anonymous?: boolean
}

/**
 * Calls the API and returns the parsed JSON response, which must pass `check` (api/checks.ts);
 * otherwise throws InvalidResponseError. Without `check` the body is ignored (e.g. 204).
 * Adds JSON headers and the saved Bearer token. Throws ApiError for non-2xx responses.
 * A 401 on a request that carried a token means the session is no longer valid:
 * the session is cleared and the browser goes to /login.
 */
export async function apiFetch<T>(path: string, options: ApiFetchOptions & { check: Check<T> }): Promise<T>
export async function apiFetch(path: string, options?: ApiFetchOptions): Promise<void>
export async function apiFetch<T>(
  path: string,
  { check, ...options }: ApiFetchOptions & { check?: Check<T> } = {},
): Promise<T | void> {
  const response = await send(path, options, 'application/json')
  if (!check) return

  const text = await response.text()
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new InvalidResponseError(path)
  }
  if (!check(value)) throw new InvalidResponseError(path)
  return value
}

/**
 * Like apiFetch, but returns the response body as a Blob. For files that need the token,
 * e.g. ticket QR codes: an <img src> can't send an Authorization header.
 */
export async function apiFetchBlob(path: string, options: ApiFetchOptions = {}): Promise<Blob> {
  const response = await send(path, options, '*/*')
  return response.blob()
}

/** Sends the request with the token; handles 401 and other errors as described on apiFetch. */
async function send(path: string, options: ApiFetchOptions, accept: string): Promise<Response> {
  const { body, headers, anonymous, ...init } = options
  const session = anonymous ? null : getSession()

  const requestHeaders = new Headers(headers)
  requestHeaders.set('Accept', accept)
  if (body !== undefined) requestHeaders.set('Content-Type', 'application/json')
  if (session) requestHeaders.set('Authorization', `Bearer ${session.token}`)

  const response = await fetch(path, {
    ...init,
    headers: requestHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  // Without a token (e.g. a failed login) a 401 is a normal error for the caller to show.
  if (response.status === 401 && session) {
    clearSession()
    if (window.location.pathname !== '/login') window.location.assign('/login')
    throw new ApiError(401, 'Sessioon on aegunud. Logi uuesti sisse.')
  }

  if (!response.ok) {
    const { message, body } = await readError(response)
    throw new ApiError(response.status, message, body)
  }

  return response
}

/**
 * Message from ASP.NET ProblemDetails (detail / title) when present, otherwise a generic one;
 * plus the parsed body, for endpoints that add their own fields to it.
 */
async function readError(response: Response): Promise<{ message: string; body?: unknown }> {
  const fallback = `Päring ebaõnnestus (${response.status})`
  try {
    const text = await response.text()
    if (!text) return { message: fallback }
    let body: unknown
    try {
      body = JSON.parse(text)
    } catch {
      // An HTML page (e.g. from a proxy) is nothing to show to the user.
      return { message: text.trimStart().startsWith('<') ? fallback : text }
    }
    const problem = (body ?? {}) as { detail?: unknown; title?: unknown; message?: unknown }
    const message = [problem.detail, problem.message, problem.title].find((m) => typeof m === 'string')
    return { message: message ?? fallback, body }
  } catch {
    return { message: fallback }
  }
}
