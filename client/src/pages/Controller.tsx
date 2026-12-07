import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react'
import { Button, Container, Heading, Section, TextField } from '@radix-ui/themes'
import { toast } from 'sonner'
import { ApiError, apiFetch } from '../api/client.ts'
import { errorMessage } from '../api/errorMessage.ts'
import type {
  CheckInConflict,
  CheckInRejection,
  CheckInResultDto,
  EventDto,
  EventStatsDto,
  TicketCheckDto,
} from '../api/types.ts'
import CheckInResultCard, { type CheckResult } from '../components/CheckInResultCard.tsx'
import { doorsOpenAt } from '../utils/entry.ts'
import { formatTime, formatWeekdayDate } from '../utils/format.ts'
import './Controller.css'

/** html5-qrcode finds its container by id. */
const SCANNER_ID = 'checkin-qr-reader'

/** The camera sees the same QR code many times a second; ignore repeats for this long. */
const SAME_CODE_PAUSE_MS = 3000

/** Upcoming events offered when there are none today (e.g. a freshly seeded database). */
const MAX_UPCOMING = 10

function isToday(iso: string): boolean {
  const date = new Date(iso)
  const today = new Date()
  return date.getFullYear() === today.getFullYear()
    && date.getMonth() === today.getMonth()
    && date.getDate() === today.getDate()
}

/** The events to pick from: today's, or the next upcoming ones if there are none today. */
function useDoorEvents() {
  const [doorEvents, setDoorEvents] = useState<{ events: EventDto[]; today: boolean } | null>(null)

  useEffect(() => {
    let cancelled = false
    apiFetch<EventDto[]>('/api/events')
      .then(list => {
        if (cancelled) return
        // Nobody comes to the door of a cancelled event.
        const active = list.filter(e => e.status !== 'Cancelled')
        const today = active.filter(e => isToday(e.startsAt))
        setDoorEvents(today.length > 0
          ? { events: today, today: true }
          // The list comes upcoming first, soonest first.
          : { events: active.filter(e => Date.parse(e.startsAt) > Date.now()).slice(0, MAX_UPCOMING), today: false })
      })
      .catch(err => { if (!cancelled) toast.error(errorMessage(err)) })
    return () => { cancelled = true }
  }, [])

  return doorEvents
}

/**
 * Two steps at the door: a scanned or typed code is looked up first (GET check, nothing is
 * marked) and shown as a preview; only "Luba sisse" on a valid ticket checks it in (POST).
 */
export default function Controller() {
  const [code, setCode] = useState('')
  const [checking, setChecking] = useState(false)
  const [admitting, setAdmitting] = useState(false)
  const [result, setResult] = useState<CheckResult | null>(null)
  /* True while a looked-up ticket waits for "Luba sisse" or "Tühista". The camera ignores codes
     meanwhile, so the QR still in front of it isn't read again. */
  const [previewOpen, setPreviewOpen] = useState(false)
  const [scanning, setScanning] = useState(false)
  const canEnter = previewOpen && result?.kind === 'preview' && result.ticket.result === 'CanEnter'

  // ---- The event at the door and its counters ----

  const doorEvents = useDoorEvents()
  const [pickedId, setPickedId] = useState<number | null>(null)
  // Until the controller picks one, the first (soonest) event.
  const eventId = pickedId ?? doorEvents?.events[0]?.id ?? null

  const [stats, setStats] = useState<EventStatsDto | null>(null)
  // Bumped after each allowed check-in, so "sees" and "ootel" are fetched again.
  const [statsVersion, setStatsVersion] = useState(0)
  // Tickets turned away on this page since it was opened: unknown, already used or cancelled.
  const [rejected, setRejected] = useState(0)

  useEffect(() => {
    if (eventId === null) return
    let cancelled = false
    apiFetch<EventStatsDto>(`/api/events/${eventId}/stats`)
      .then(data => { if (!cancelled) setStats(data) })
      // The counters just show "–"; checking tickets works without them.
      .catch(() => { if (!cancelled) setStats(null) })
    return () => { cancelled = true }
  }, [eventId, statsVersion])

  // Figures of another event (the previous pick) are never shown for this one.
  const eventStats = stats?.eventId === eventId ? stats : null

  const inputRef = useRef<HTMLInputElement>(null)
  const admitRef = useRef<HTMLButtonElement>(null)
  // Refs: read synchronously by check(), admit() and the scanner callback, between renders.
  const busyRef = useRef(false)
  const scanningRef = useRef(false)
  const lastScanRef = useRef<{ code: string; at: number } | null>(null)

  /* Ready for the next ticket. Not while the camera is on: on a phone, focusing the field would
     open the keyboard over the camera view. */
  const focusCodeField = () => {
    if (!scanningRef.current) inputRef.current?.focus()
  }

  /* Step 1: look the ticket up (GET check) without using it, and show it. Every answer but an
     error opens the preview, which waits for "Luba sisse" (CanEnter only) or "Tühista". */
  const check = async (rawCode: string) => {
    const normalized = rawCode.trim().toUpperCase()
    if (!normalized || busyRef.current) return

    busyRef.current = true
    setChecking(true)
    try {
      const ticket = await apiFetch<TicketCheckDto>(`/api/tickets/${encodeURIComponent(normalized)}/check`)
      setResult({ kind: 'preview', ticket })
      setPreviewOpen(true)
      // Too early or expired isn't counted: the ticket is fine, it's just not its time.
      if (ticket.result === 'AlreadyUsed' || ticket.result === 'Cancelled') setRejected(n => n + 1)
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setResult({ kind: 'unknown', code: normalized })
        setPreviewOpen(true)
        setRejected(n => n + 1)
      } else {
        setResult(null)
        setPreviewOpen(false)
        toast.error(errorMessage(err))
      }
    } finally {
      busyRef.current = false
      setChecking(false)
      setCode('')
      // A valid ticket moves the focus to "Luba sisse" instead (the effect below).
      focusCodeField()
    }
  }

  /* The preview is closed: the camera may read codes again. The QR that was just handled is
     probably still in front of it, so it is ignored for another SAME_CODE_PAUSE_MS from now. */
  const closePreview = () => {
    setPreviewOpen(false)
    const last = lastScanRef.current
    if (last) lastScanRef.current = { code: last.code, at: Date.now() }
    focusCodeField()
  }

  // Step 2, only for a CanEnter preview: check the ticket in (POST) and show how that went.
  const admit = async () => {
    if (!canEnter || result?.kind !== 'preview' || busyRef.current) return
    const ticketCode = result.ticket.code

    busyRef.current = true
    setAdmitting(true)
    try {
      const ticket = await apiFetch<CheckInResultDto>(
        `/api/tickets/${encodeURIComponent(ticketCode)}/check-in`,
        { method: 'POST' },
      )
      setResult({ kind: 'allowed', ticket })
      setStatsVersion(v => v + 1)
      closePreview()
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Another controller let them in after the look-up (or the event was cancelled meanwhile).
        const conflict = err.body as CheckInConflict | undefined
        setResult(conflict?.reason === 'Cancelled'
          ? { kind: 'cancelled', code: ticketCode }
          : { kind: 'used', code: ticketCode, usedAt: conflict?.usedAt })
        setRejected(n => n + 1)
        // Someone else's check-in changed "sees" and "ootel".
        setStatsVersion(v => v + 1)
        closePreview()
      } else if (err instanceof ApiError && err.status === 404) {
        setResult({ kind: 'unknown', code: ticketCode })
        setRejected(n => n + 1)
        closePreview()
      } else if (err instanceof ApiError && err.status === 422) {
        // The entry window closed between the look-up and the click.
        const reason = (err.body as CheckInRejection | undefined)?.reason
        setResult({ kind: reason === 'Expired' ? 'expired' : 'early', code: ticketCode, message: err.message })
        closePreview()
      } else {
        // The preview stays, so "Luba sisse" can be tried again.
        toast.error(errorMessage(err))
      }
    } finally {
      busyRef.current = false
      setAdmitting(false)
    }
  }

  // "Tühista": the card goes away and the camera reads codes again.
  const cancel = () => {
    if (busyRef.current) return
    setResult(null)
    closePreview()
  }

  // Each new valid ticket moves the focus to "Luba sisse", so Enter lets them in.
  useEffect(() => {
    if (canEnter) admitRef.current?.focus()
  }, [canEnter, result])

  /* While a preview is open: Esc = "Tühista", Enter = "Luba sisse". Enter on a control does that
     control's own thing (a focused button is clicked; the code field submits its form). */
  const onPreviewKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      cancel()
    } else if (e.key === 'Enter' && canEnter) {
      const target = e.target as HTMLElement | null
      if (target?.closest('button, a, input, select, textarea')) return
      e.preventDefault()
      void admit()
    }
  })

  useEffect(() => {
    if (!previewOpen) return
    const handler = (e: KeyboardEvent) => onPreviewKey(e)
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [previewOpen])

  // Called from the scanner, which keeps the callback it was started with.
  const onScan = useEffectEvent((text: string) => {
    const scanned = text.trim().toUpperCase()
    const last = lastScanRef.current
    const now = Date.now()
    if (busyRef.current || previewOpen) return
    if (last && last.code === scanned && now - last.at < SAME_CODE_PAUSE_MS) return
    lastScanRef.current = { code: scanned, at: now }
    void check(scanned)
  })

  useEffect(() => {
    scanningRef.current = scanning
    if (!scanning) return

    let cancelled = false
    let scanner: import('html5-qrcode').Html5Qrcode | null = null

    // Loaded only when needed: the library is large and most visits never open the camera.
    const started = import('html5-qrcode')
      .then(async ({ Html5Qrcode, Html5QrcodeSupportedFormats }) => {
        if (cancelled) return
        scanner = new Html5Qrcode(SCANNER_ID, {
          verbose: false,
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        })
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: (width, height) => {
            const side = Math.floor(Math.min(width, height) * 0.7)
            return { width: side, height: side }
          } },
          (decodedText) => onScan(decodedText),
          undefined,
        )
      })
      .catch((err: unknown) => {
        if (cancelled) return
        toast.error(cameraErrorMessage(err))
        setScanning(false)
      })

    return () => {
      cancelled = true
      // start() may still be running; stop once it has settled.
      void started.finally(() => {
        if (scanner?.isScanning) {
          scanner.stop().then(() => scanner?.clear()).catch(() => {})
        }
      })
    }
  }, [scanning])

  const toggleScanning = () => {
    if (scanning) {
      setScanning(false)
      inputRef.current?.focus()
      return
    }
    if (!window.isSecureContext || !navigator.mediaDevices) {
      toast.error('Kaamera töötab ainult turvalise (HTTPS) ühendusega lehel.')
      return
    }
    lastScanRef.current = null
    setScanning(true)
  }

  // A typed code is looked up (a new one replaces an open preview); Enter in the empty field is "Luba sisse".
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!code.trim()) {
      if (canEnter) {
        void admit()
      } else {
        inputRef.current?.focus()
      }
      return
    }
    void check(code)
  }

  return (
    <Container size="1" px="4">
      <Section size="1" className="checkin-page">
        <div>
          <p className="checkin-eyebrow">Kontrolör</p>
          <Heading as="h1" size="7">Piletikontroll</Heading>
        </div>

        <div className="checkin-field">
          <label htmlFor="checkin-event" className="checkin-label">
            {doorEvents?.today === false ? 'Täna üritusi pole, järgmised üritused' : 'Täna'}
          </label>
          <select
            id="checkin-event"
            className="checkin-select"
            value={eventId ?? ''}
            disabled={!doorEvents || doorEvents.events.length === 0}
            onChange={(e) => setPickedId(Number(e.target.value))}
          >
            {!doorEvents && <option value="">Laadin üritusi…</option>}
            {doorEvents?.events.length === 0 && <option value="">Tulevasi üritusi pole</option>}
            {doorEvents?.events.map(ev => (
              <option key={ev.id} value={ev.id}>
                {ev.name} · {doorEvents.today ? '' : `${formatWeekdayDate(ev.startsAt)} · `}
                Algus {formatTime(ev.startsAt)} · uksed {formatTime(doorsOpenAt(ev.startsAt))}
              </option>
            ))}
          </select>
        </div>

        {/* The camera view goes inside the frame; before that, the corner brackets show where. */}
        <div className="checkin-camera">
          {scanning ? (
            <div id={SCANNER_ID} className="checkin-scanner" />
          ) : (
            <div className="checkin-frame" aria-hidden="true">
              <span className="checkin-corner checkin-corner--tl" />
              <span className="checkin-corner checkin-corner--tr" />
              <span className="checkin-corner checkin-corner--bl" />
              <span className="checkin-corner checkin-corner--br" />
              <span className="checkin-frame-line" />
            </div>
          )}
          <p className="checkin-camera-hint">Suuna kaamera QR-koodile</p>
          <Button
            type="button"
            size="3"
            variant="soft"
            aria-pressed={scanning}
            onClick={toggleScanning}
          >
            <i className={`ti ${scanning ? 'ti-camera-off' : 'ti-camera'}`} aria-hidden="true" />
            {scanning ? 'Lõpeta skaneerimine' : 'Skaneeri'}
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="checkin-form">
          <div className="checkin-field checkin-code-field">
            <label htmlFor="checkin-code" className="checkin-label">või sisesta kood</label>
            <TextField.Root
              ref={inputRef}
              id="checkin-code"
              size="3"
              className="checkin-code"
              placeholder="Pileti kood"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              autoFocus
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              enterKeyHint="go"
            />
          </div>
          <Button type="submit" size="3" loading={checking}>Kontrolli</Button>
        </form>

        {/* Always rendered, so screen readers announce each new result in it. The buttons stay
            outside it: only the card is read out. */}
        <div role="status" aria-live="polite" aria-atomic="true">
          {result && <CheckInResultCard result={result} />}
        </div>

        {previewOpen && (
          <div className="checkin-actions">
            {canEnter && (
              <Button
                ref={admitRef}
                type="button"
                size="4"
                color="green"
                className="checkin-admit"
                loading={admitting}
                onClick={() => void admit()}
              >
                <i className="ti ti-door-enter" aria-hidden="true" />
                Luba sisse
              </Button>
            )}
            <Button
              type="button"
              size="4"
              variant="soft"
              color="gray"
              disabled={admitting}
              aria-keyshortcuts="Escape"
              onClick={cancel}
            >
              Tühista
            </Button>
          </div>
        )}

        <dl className="checkin-counts">
          <div className="checkin-count">
            <dt>sees</dt>
            <dd className="tabular">{eventStats ? eventStats.checkedIn : '–'}</dd>
          </div>
          <div className="checkin-count">
            <dt>ootel</dt>
            <dd className="tabular">{eventStats ? eventStats.sold - eventStats.checkedIn : '–'}</dd>
          </div>
          <div className="checkin-count">
            <dt>tagasi lükatud</dt>
            <dd className="tabular">{rejected}</dd>
          </div>
        </dl>
      </Section>
    </Container>
  )
}

/** html5-qrcode rejects with a DOMException or a plain string, depending on where it failed. */
function cameraErrorMessage(err: unknown): string {
  const text = err instanceof Error ? `${err.name} ${err.message}` : String(err)
  if (/NotAllowed|Permission/i.test(text)) {
    return 'Kaamera kasutamiseks luba brauseris ligipääs kaamerale.'
  }
  if (/NotFound|Overconstrained|no camera/i.test(text)) {
    return 'Kaamerat ei leitud.'
  }
  return 'Kaamerat ei õnnestunud käivitada.'
}
