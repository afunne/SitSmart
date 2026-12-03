import { ApiError, InvalidResponseError } from './client.ts'

/**
 * Estonian message to show (usually in a toast) for an error thrown by apiFetch.
 * 409 is a business rule (seat taken, event has tickets…), so the API's own message is shown.
 * InvalidResponseError: the answer came, but its data is broken. Anything else means the request
 * never got an answer.
 */
export function errorMessage(err: unknown): string {
  if (err instanceof InvalidResponseError) return 'Server saatis vigased andmed. Proovi hiljem uuesti.'
  if (!(err instanceof ApiError)) return 'Ühendus serveriga katkes'

  switch (err.status) {
    case 400: return 'Kontrolli andmeid'
    case 403: return 'Sul pole selle tegevuse jaoks õigusi'
    case 404: return 'Ei leitud'
    case 409: return err.message
    // "Try again in N seconds": the API's own message says how long.
    case 429: return err.message
    // The API's 503 (e.g. e-mail couldn't be sent) is ProblemDetails with an Estonian "detail";
    // a 503 page from a proxy is not, and gets the general message below.
    case 503: {
      const detail = (err.body as { detail?: unknown } | undefined)?.detail
      if (typeof detail === 'string') return detail
      break
    }
  }

  // ASP.NET's own 5xx titles are in English.
  if (err.status >= 500) return 'Serveris tekkis viga. Proovi hiljem uuesti.'

  // E.g. 401 "Sessioon on aegunud. Logi uuesti sisse." from apiFetch.
  return err.message
}
