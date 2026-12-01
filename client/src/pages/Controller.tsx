import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react'
import { Button, Container, Heading, Section, Text, TextField } from '@radix-ui/themes'
import { toast } from 'sonner'
import { ApiError, apiFetch } from '../api/client.ts'
import { errorMessage } from '../api/errorMessage.ts'
import type { CheckInConflict, CheckInRejection, CheckInResultDto, EventDto, EventStatsDto } from '../api/types.ts'
import { doorsOpenAt } from '../utils/entry.ts'
import { formatDateTime, formatTime, formatWeekdayDate, rowLabel } from '../utils/format.ts'
import './Controller.css'

type CheckResult =
  | { kind: 'allowed'; ticket: CheckInResultDto }
  | { kind: 'used'; code: string; usedAt?: string }
  // 409 with reason "Cancelled": the event isn't taking place and the ticket was refunded.
  | { kind: 'cancelled'; code: string }
  | { kind: 'unknown'; code: string }
  // 422: a valid ticket outside its entry window; message is the API's ("Liiga vara - …").
  | { kind: 'early' | 'expired'; code: string; message: string }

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

export default function Controller() {
  const [code, setCode] = useState('')
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<CheckResult | null>(null)
  const [scanning, setScanning] = useState(false)

  // ---- The event at the door and its counters ----

  const doorEvents = useDoorEvents()
  const [pickedId, setPickedId] = useState<number | null>(null)
  // Until the controller picks one, the first (soonest) event.
  const eventId = pickedId ?? doorEvents?.events[0]?.id ?? null

  const [stats, setStats] = useState<EventStatsDto | null>(null)
  // Bumped after each allowed check-in, so "sees" and "ootel" are fetched again.
  const [statsVersion, setStatsVersion] = useState(0)
  // 404 and 409 answers on this page since it was opened.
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
  // Refs: read synchronously by check() and the scanner callback, between renders.
  const busyRef = useRef(false)
  const scanningRef = useRef(false)
  const lastScanRef = useRef<{ code: string; at: number } | null>(null)

  const check = async (rawCode: string) => {
    const normalized = rawCode.trim().toUpperCase()
    if (!normalized || busyRef.current) return

    busyRef.current = true
    setChecking(true)
    try {
      const ticket = await apiFetch<CheckInResultDto>(
        `/api/tickets/${encodeURIComponent(normalized)}/check-in`,
        { method: 'POST' },
      )
      setResult({ kind: 'allowed', ticket })
      setStatsVersion(v => v + 1)
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const conflict = err.body as CheckInConflict | undefined
        setResult(conflict?.reason === 'Cancelled'
          ? { kind: 'cancelled', code: normalized }
          : { kind: 'used', code: normalized, usedAt: conflict?.usedAt })
        setRejected(n => n + 1)
      } else if (err instanceof ApiError && err.status === 404) {
        setResult({ kind: 'unknown', code: normalized })
        setRejected(n => n + 1)
      } else if (err instanceof ApiError && err.status === 422) {
        // Not counted as rejected: the ticket is fine, it's just not its time (the buyer may come back).
        const reason = (err.body as CheckInRejection | undefined)?.reason
        setResult({ kind: reason === 'Expired' ? 'expired' : 'early', code: normalized, message: err.message })
      } else {
        setResult(null)
        toast.error(errorMessage(err))
      }
    } finally {
      busyRef.current = false
      setChecking(false)
      // Ready for the next ticket. Not while the camera is on: on a phone, focusing the field
      // would open the keyboard over the camera view.
      setCode('')
      if (!scanningRef.current) inputRef.current?.focus()
    }
  }

  // Called from the scanner, which keeps the callback it was started with.
  const onScan = useEffectEvent((text: string) => {
    const scanned = text.trim().toUpperCase()
    const last = lastScanRef.current
    const now = Date.now()
    if (busyRef.current || (last && last.code === scanned && now - last.at < SAME_CODE_PAUSE_MS)) return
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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!code.trim()) {
      inputRef.current?.focus()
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

        {/* Always rendered, so screen readers announce each new result in it. */}
        <div role="status" aria-live="polite" aria-atomic="true">
          {result && <ResultCard result={result} />}
        </div>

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

/** Green, red, amber or grey card; each has its own icon and word, so the result doesn't rely on color. */
function ResultCard({ result }: { result: CheckResult }) {
  switch (result.kind) {
    case 'allowed':
      return (
        <div className="checkin-result checkin-result--allowed">
          <span className="checkin-result-icon"><i className="ti ti-check" aria-hidden="true" /></span>
          <div className="checkin-result-text">
            <p className="checkin-result-title">Lubatud</p>
            <Text as="p" size="3" weight="medium" className="tabular">
              Rida {rowLabel(result.ticket.row)}, koht {result.ticket.number} · märgitud kasutatuks{' '}
              {formatTime(result.ticket.usedAt)}
            </Text>
            {/* Which event the ticket is for, so a ticket for another event stands out. */}
            <Text as="p" size="2">{result.ticket.eventName} · {result.ticket.code}</Text>
          </div>
        </div>
      )
    case 'used':
      return (
        <div className="checkin-result checkin-result--used">
          <span className="checkin-result-icon"><i className="ti ti-x" aria-hidden="true" /></span>
          <div className="checkin-result-text">
            <p className="checkin-result-title">Juba kasutatud</p>
            {result.usedAt && (
              <Text as="p" size="3" weight="medium" className="tabular">Kasutati {formatDateTime(result.usedAt)}</Text>
            )}
            <Text as="p" size="2">{result.code}</Text>
          </div>
        </div>
      )
    case 'cancelled':
      return (
        <div className="checkin-result checkin-result--cancelled">
          <span className="checkin-result-icon"><i className="ti ti-x" aria-hidden="true" /></span>
          <div className="checkin-result-text">
            <p className="checkin-result-title">Üritus on tühistatud</p>
            <Text as="p" size="3" weight="medium">Pilet ei kehti, raha on tagastatud.</Text>
            <Text as="p" size="2">{result.code}</Text>
          </div>
        </div>
      )
    case 'unknown':
      return (
        <div className="checkin-result checkin-result--unknown">
          <span className="checkin-result-icon"><i className="ti ti-question-mark" aria-hidden="true" /></span>
          <div className="checkin-result-text">
            <p className="checkin-result-title">Tundmatu pilet</p>
            <Text as="p" size="2">{result.code}</Text>
          </div>
        </div>
      )
    case 'early':
    case 'expired':
      return (
        <div className="checkin-result checkin-result--warning">
          <span className="checkin-result-icon"><i className="ti ti-clock" aria-hidden="true" /></span>
          <div className="checkin-result-text">
            <p className="checkin-result-title">{result.kind === 'early' ? 'Liiga vara' : 'Pilet on aegunud'}</p>
            <Text as="p" size="3" weight="medium" className="tabular">{result.message}</Text>
            <Text as="p" size="2">{result.code}</Text>
          </div>
        </div>
      )
  }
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
