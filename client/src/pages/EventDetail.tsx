import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Badge,
  Box,
  Button,
  Callout,
  Card,
  Container,
  Flex,
  Heading,
  IconButton,
  Link,
  Section,
  Skeleton,
  Text,
  VisuallyHidden,
} from '@radix-ui/themes'
import { Link as RouterLink, useLocation, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { isEvent, isReservation, isSeatMap, isTicket, listOf } from '../api/checks.ts'
import { ApiError, apiFetch } from '../api/client.ts'
import { errorMessage } from '../api/errorMessage.ts'
import type {
  CreateReservationRequest,
  EventDto,
  ReservationDto,
  SeatDto,
  SeatMapDto,
  SeatState,
} from '../api/types.ts'
import { useAuth } from '../auth/AuthContext.tsx'
import ErrorCallout from '../components/ErrorCallout.tsx'
import SeatMap from '../components/SeatMap.tsx'
import { useSeatSocket, type SeatMessage } from '../hooks/useSeatSocket.ts'
import { defaultEventImage } from '../utils/defaultEventImage.ts'
import { arrivalAdvice } from '../utils/entry.ts'
import { hallTypeInfo } from '../utils/hallType.ts'
import { SEAT_STATE_TEXT, formatLongDateTime, formatPrice, rowLabel, seatName } from '../utils/format.ts'
import './EventDetail.css'

/** Same as ReservationService.MaxActiveReservationsPerUser in the API (counted across all events). */
const MAX_ACTIVE_RESERVATIONS = 6

const SEAT_TAKEN = 'Koht on juba võetud - vali mõni teine'

const EVENT_CANCELLED = 'Üritus on tühistatud'

/** The seat state each WebSocket message moves a seat to. */
const SOCKET_SEAT_STATE: Record<SeatMessage['type'], SeatState> = {
  SeatReserved: 'Reserved',
  SeatReleased: 'Free',
  SeatSold: 'Sold',
}

/** How long a seat changed by someone else pulses: .seat--changed runs 3 × 600 ms. */
const PULSE_MS = 1800

/** The hold timer turns urgent (and is announced once) this long before the hold runs out. */
const HOLD_WARNING_MS = 60_000

/** Announcements this close together are read as one, so a burst of seat changes isn't cut off. */
const ANNOUNCE_JOIN_MS = 1500

/**
 * The page's one polite live region: seat changes by other buyers and the 1-minute hold warning.
 * Each message gets a new key, so the same text twice in a row is still read out.
 */
function useAnnouncer() {
  const [message, setMessage] = useState<{ id: number; text: string; at: number } | null>(null)

  const announce = useCallback((text: string) => {
    const at = Date.now()
    setMessage((prev) => ({
      id: (prev?.id ?? 0) + 1,
      text: prev && at - prev.at < ANNOUNCE_JOIN_MS ? `${prev.text} ${text}` : text,
      at,
    }))
  }, [])

  const region = (
    <VisuallyHidden asChild>
      <div aria-live="polite" aria-atomic="true">
        {message && <p key={message.id}>{message.text}</p>}
      </div>
    </VisuallyHidden>
  )

  return { announce, region }
}

/** 272_000 → "04:32". Rounds up, so the display reaches 00:00 exactly when the hold expires. */
function formatCountdown(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(Math.floor(totalSeconds / 60))}:${pad(totalSeconds % 60)}`
}

/** The event's picture, or the default one when there is no URL or it fails to load. */
function EventPicture({ event }: { event: EventDto }) {
  const [failed, setFailed] = useState(false)
  const useDefault = !event.imageUrl || failed
  return (
    <img
      className="event-detail-image"
      src={useDefault ? defaultEventImage(event.hallType) : event.imageUrl!}
      alt=""
      width={384}
      height={216}
      onError={() => setFailed(true)}
    />
  )
}

interface EventData {
  /** Which event this is, so data from the previous /events/:id isn't shown for a new one. */
  eventId: number
  event: EventDto
  seatMap: SeatMapDto
}

/** Loads the event and its seat map, and keeps the seats in state. */
function useEventData(eventId: number) {
  const valid = Number.isInteger(eventId) && eventId > 0
  const [data, setData] = useState<EventData | null>(null)
  const [error, setError] = useState<{ eventId: number; message: string } | null>(null)

  useEffect(() => {
    if (!valid) return
    let cancelled = false
    Promise.all([
      apiFetch(`/api/events/${eventId}`, { check: isEvent }),
      apiFetch(`/api/events/${eventId}/seats`, { check: isSeatMap }),
    ])
      .then(([event, seatMap]) => { if (!cancelled) setData({ eventId, event, seatMap }) })
      .catch((err) => { if (!cancelled) setError({ eventId, message: errorMessage(err) }) })
    return () => { cancelled = true }
  }, [eventId, valid])

  /**
   * Sets one seat's state, e.g. after reserving it or when the WebSocket reports that another
   * buyer took it. Stable between renders, so it can be passed to hooks and effects.
   * keepMine: leave the seat alone if it is ours (checked against the latest state, so it also
   * holds when our own 'Mine' update is still queued).
   */
  const updateSeat = useCallback((seatId: number, state: SeatState, { keepMine = false } = {}) => {
    setData((prev) => {
      if (!prev) return prev
      const seats = prev.seatMap.seats
      const changes = (s: SeatDto) => s.seatId === seatId && s.state !== state && !(keepMine && s.state === 'Mine')
      if (!seats.some(changes)) return prev
      return {
        ...prev,
        seatMap: { ...prev.seatMap, seats: seats.map((s) => (s.seatId === seatId ? { ...s, state } : s)) },
      }
    })
  }, [])

  /**
   * Fetches the event and its seat map again, e.g. after a 409 showed that ours was out of date.
   * The event too, because the 409 may mean it was cancelled. Returns the event; throws on failure.
   */
  const reload = useCallback(async () => {
    const [event, seatMap] = await Promise.all([
      apiFetch(`/api/events/${eventId}`, { check: isEvent }),
      apiFetch(`/api/events/${eventId}/seats`, { check: isSeatMap }),
    ])
    setData((prev) => (prev && prev.eventId === eventId ? { ...prev, event, seatMap } : prev))
    return event
  }, [eventId])

  return {
    data: data?.eventId === eventId ? data : null,
    error: !valid ? 'Üritust ei leitud.' : error?.eventId === eventId ? error.message : null,
    updateSeat,
    reload,
  }
}

const bySeat = (a: ReservationDto, b: ReservationDto) => a.row - b.row || a.number - b.number

export default function EventDetail() {
  const { id } = useParams()
  const eventId = Number(id)
  const { data, error, updateSeat, reload } = useEventData(eventId)
  const { user } = useAuth()
  const isBuyer = user?.role === 'Buyer'
  /** Cancelled by an admin: no seat map, nothing to pick or buy. */
  const isCancelled = data?.event.status === 'Cancelled'
  const navigate = useNavigate()
  const location = useLocation()

  /** The buyer's active holds in all events; the limit counts all of them. */
  const [reservations, setReservations] = useState<ReservationDto[]>([])
  /** Seats with a request in flight; a second click on them is ignored. */
  const pending = useRef(new Set<number>())

  const loadReservations = useCallback(async () => {
    setReservations(await apiFetch('/api/reservations/my', { check: listOf(isReservation) }))
  }, [])

  useEffect(() => {
    if (!isBuyer) return
    let cancelled = false
    apiFetch('/api/reservations/my', { check: listOf(isReservation) })
      .then((list) => { if (!cancelled) setReservations(list) })
      .catch((err) => { if (!cancelled) toast.error(errorMessage(err)) })
    return () => { cancelled = true }
  }, [isBuyer])

  /** Brings the event, seats and holds back in line with the server. Returns the event, or null if that failed. */
  const resync = useCallback(async () => {
    try {
      const [event] = await Promise.all([reload(), loadReservations()])
      return event
    } catch (err) {
      toast.error(errorMessage(err))
      return null
    }
  }, [reload, loadReservations])

  // Cancelling deleted the event's holds on the server, so none are shown (or counted down) here.
  const selected = isBuyer && !isCancelled ? reservations.filter((r) => r.eventId === eventId).sort(bySeat) : []

  // ---- Hold countdown: to the earliest expiresAt among this event's selected seats ----

  const earliestExpiry = selected.length > 0 ? Math.min(...selected.map((r) => Date.parse(r.expiresAt))) : null
  const [now, setNow] = useState(() => Date.now())
  const { announce, region: liveRegion } = useAnnouncer()
  // The expiry the 1-minute warning was last announced for, so each hold is warned about once.
  const warnedExpiry = useRef<number | null>(null)

  useEffect(() => {
    if (earliestExpiry === null) return
    const tick = () => {
      const current = Date.now()
      setNow(current)
      if (current >= earliestExpiry - HOLD_WARNING_MS && current < earliestExpiry && warnedExpiry.current !== earliestExpiry) {
        warnedExpiry.current = earliestExpiry
        announce('Broneeringu aeg lõpeb vähem kui minuti pärast. Osta kohad enne, kui need vabastatakse.')
      }
      // At 0: drop the expired holds and reload. Seats held later stay selected (the server
      // still holds them), and the countdown moves on to the next one. If the server's clock
      // is a bit behind and still returns the hold, the next tick simply tries again.
      if (current >= earliestExpiry) {
        setReservations((prev) => prev.filter((r) => Date.parse(r.expiresAt) > current))
        // Fixed id: if the server still returns the hold, the next tick updates this toast instead of adding one.
        toast.error('Broneeringu aeg sai läbi ja kohad vabastati. Vali kohad uuesti.', { id: 'hold-expired' })
        void resync()
      }
    }
    tick() // `now` may be stale if no countdown was running
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [earliestExpiry, resync, announce])

  const remainingMs = earliestExpiry === null ? null : Math.max(0, earliestExpiry - now)

  // ---- Purchase ----

  const [purchasing, setPurchasing] = useState(false)

  /** Buys the selected seats one by one; stops at the first failure. */
  const purchase = async () => {
    if (purchasing || selected.length === 0) return
    setPurchasing(true)
    let bought = 0
    let startsAt: string | null = null
    try {
      for (const reservation of selected) {
        const ticket = await apiFetch(`/api/reservations/${reservation.id}/purchase`, { check: isTicket, method: 'POST' })
        bought++
        startsAt = ticket.startsAt
        updateSeat(reservation.seatId, 'Sold')
        setReservations((prev) => prev.filter((r) => r.id !== reservation.id))
      }
      // The toast stays up on /my-tickets, so there is no need to wait here.
      toast.success(bought === 1 ? 'Pilet ostetud!' : 'Piletid ostetud!', {
        description: startsAt ? (
          <span className="toast-advice">
            <i className="ti ti-clock" aria-hidden="true" />
            {arrivalAdvice(startsAt)}
          </span>
        ) : undefined,
      })
      navigate('/my-tickets')
    } catch (err) {
      const reason = errorMessage(err)
      toast.error(bought > 0
        ? `${reason} ${bought} piletit jõuti osta, need on lehel „Minu piletid”.`
        : reason)
      await resync()
    } finally {
      setPurchasing(false)
    }
  }

  const reserve = async (seat: SeatDto) => {
    if (reservations.length >= MAX_ACTIVE_RESERVATIONS) {
      toast.error(`Korraga saab broneerida kuni ${MAX_ACTIVE_RESERVATIONS} kohta. Osta või tühista olemasolevad broneeringud.`, {
        id: 'reservation-limit',
      })
      return
    }

    try {
      const body: CreateReservationRequest = { seatId: seat.seatId }
      const reservation = await apiFetch(`/api/events/${eventId}/reservations`, {
        check: isReservation,
        method: 'POST',
        body,
      })
      updateSeat(seat.seatId, 'Mine')
      setReservations((prev) => [...prev, reservation])
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // A 409 is a taken seat, or the event was cancelled while the page was open; the
        // reloaded event tells which (and a cancelled one then shows the notice instead of seats).
        const event = await resync()
        toast.error(event?.status === 'Cancelled' ? EVENT_CANCELLED : SEAT_TAKEN)
      } else {
        toast.error(errorMessage(err))
      }
    }
  }

  const cancel = async (seatId: number) => {
    const reservation = reservations.find((r) => r.eventId === eventId && r.seatId === seatId)
    if (!reservation) {
      // Shown as ours but we don't know the hold (e.g. made in another tab): fetch it and retry.
      await resync()
      return
    }

    try {
      await apiFetch(`/api/reservations/${reservation.id}`, { method: 'DELETE' })
      updateSeat(seatId, 'Free')
      setReservations((prev) => prev.filter((r) => r.id !== reservation.id))
    } catch (err) {
      toast.error(errorMessage(err))
      // 404: the hold is already gone; show the seat as it really is.
      if (err instanceof ApiError && err.status === 404) await resync()
    }
  }

  /** Runs one seat request at a time per seat, so a double click doesn't send two. */
  const withPending = async (seatId: number, action: () => Promise<void>) => {
    if (pending.current.has(seatId)) return
    pending.current.add(seatId)
    try {
      await action()
    } finally {
      pending.current.delete(seatId)
    }
  }

  const goToLogin = () => navigate('/login', { state: { from: location } })

  const handleSeatClick = (seat: SeatDto) => {
    if (!isBuyer) {
      goToLogin()
      return
    }
    if (purchasing || isCancelled) return
    if (seat.state === 'Free') void withPending(seat.seatId, () => reserve(seat))
    else if (seat.state === 'Mine') void withPending(seat.seatId, () => cancel(seat.seatId))
  }

  // ---- Live updates from other buyers ----

  /** Seats that just changed; SeatMap pulses them. */
  const [changedSeatIds, setChangedSeatIds] = useState<Set<number>>(() => new Set())
  const pulseTimers = useRef(new Map<number, number>())

  useEffect(() => {
    const timers = pulseTimers.current
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [])

  const pulse = (seatId: number) => {
    window.clearTimeout(pulseTimers.current.get(seatId))
    setChangedSeatIds((prev) => new Set(prev).add(seatId))
    pulseTimers.current.set(seatId, window.setTimeout(() => {
      pulseTimers.current.delete(seatId)
      setChangedSeatIds((prev) => {
        const next = new Set(prev)
        next.delete(seatId)
        return next
      })
    }, PULSE_MS))
  }

  /** The server sends these for our own changes too; those are already shown, so they are skipped. */
  const handleSeatMessage = (message: SeatMessage) => {
    // Our request for this seat is still running: its response sets the state (or a 409 resyncs).
    if (pending.current.has(message.seatId)) return

    const current = data?.seatMap.seats.find((s) => s.seatId === message.seatId)
    const state = SOCKET_SEAT_STATE[message.type]
    if (!current || current.state === state) return
    if (message.type === 'SeatReserved' && current.state === 'Mine') return

    updateSeat(message.seatId, state, { keepMine: message.type === 'SeatReserved' })
    // Our own seat being sold or expiring isn't someone else's change, so it neither pulses nor is announced.
    if (current.state !== 'Mine') {
      pulse(message.seatId)
      announce(`${seatName(current.row, current.number)} on nüüd ${SEAT_STATE_TEXT[state]}.`)
    }
  }

  /** Changes made while offline were missed, so the seats (and a buyer's holds) are fetched again. */
  const handleReconnect = () => {
    toast.success('Ühendus taastatud', { id: 'socket-reconnected' })
    if (isBuyer) {
      void resync()
    } else {
      reload().catch((err) => toast.error(errorMessage(err)))
    }
  }

  const { connected } = useSeatSocket(eventId, handleSeatMessage, handleReconnect)

  const backLink = (
    <Link asChild size="2" className="tap-target">
      <RouterLink to="/"><i className="ti ti-arrow-left" aria-hidden="true" /> Kõik üritused</RouterLink>
    </Link>
  )

  if (error) {
    return (
      <Container size="4" px="4">
        <Section size="2">
          <Box mb="4">{backLink}</Box>
          <Heading as="h1" size="8" mb="4">Üritust ei õnnestunud avada</Heading>
          <ErrorCallout message={error} />
        </Section>
      </Container>
    )
  }

  return (
    <Container size="4" px="4">
      <Section size="2">
        {/* Event info in a narrow column on the left, the seat map and the selection bar on the right
            (one column under Radix's md breakpoint). */}
        <div className="event-detail">
          <div className="event-detail-info">
            {backLink}
            {data ? (
              <>
                {/* key: a new event starts with a fresh load-failure state. */}
                <EventPicture key={data.event.id} event={data.event} />
                <Flex align="center" gap="2" wrap="wrap">
                  <p className="event-type-label">{hallTypeInfo(data.event.hallType).label}</p>
                  {isCancelled && <Badge color="red" variant="solid" size="2">Tühistatud</Badge>}
                </Flex>
                <Heading as="h1" size="8" className="event-detail-title">{data.event.name}</Heading>
                <div className="event-detail-meta">
                  <span className="tabular">{formatLongDateTime(data.event.startsAt)}</span>
                  <span className="tabular">
                    {data.event.hallName} · {data.seatMap.rows} rida × {data.seatMap.seatsPerRow}{' '}
                    {data.seatMap.seatsPerRow === 1 ? 'koht' : 'kohta'}
                  </span>
                  <span className="event-detail-price tabular">Pilet {formatPrice(data.event.price)}</span>
                </div>
                {data.event.description && (
                  <p className="event-detail-description">{data.event.description}</p>
                )}
              </>
            ) : (
              <>
                <Skeleton className="event-detail-image" />
                {/* The page's h1 is there while loading too; screen readers hear what is coming. */}
                <Heading as="h1" size="8" className="event-detail-title">
                  <VisuallyHidden>Laen üritust…</VisuallyHidden>
                  <Skeleton width="80%" height="36px" />
                </Heading>
                <Skeleton width="70%" height="18px" />
                <Skeleton width="60%" height="18px" />
              </>
            )}
          </div>

          {liveRegion}

          {isCancelled ? (
            // No seat map: nothing can be picked, and the buyers' tickets are already refunded.
            <section className="event-detail-seats" aria-label="Kohad">
              <Callout.Root color="red" size="3">
                <Callout.Icon><i className="ti ti-calendar-x" aria-hidden="true" /></Callout.Icon>
                <Callout.Text>Üritus on tühistatud. Piletite raha tagastatakse.</Callout.Text>
              </Callout.Root>
            </section>
          ) : (
            <section className="event-detail-seats" aria-labelledby="seats-heading">
              <div className="event-detail-seats-header">
                <Heading as="h2" size="6" id="seats-heading">Vali koht</Heading>
                {!connected ? (
                  <Badge size="2" color="amber" variant="solid" role="status">
                    <i className="ti ti-wifi-off" aria-hidden="true" />
                    Ühendus katkes - proovin uuesti...
                  </Badge>
                ) : (
                  // Only logged-in users have the live connection (the socket needs the token).
                  user && <Text size="2" className="event-detail-live">Kohad uuenevad reaalajas</Text>
                )}
              </div>
  
              {/* minWidth 0 lets a wide hall scroll inside the card instead of stretching the grid.
                  Less padding on phones, so more seats fit before it scrolls. */}
              <Card size={{ initial: '1', sm: '3' }} style={{ minWidth: 0 }}>
                {data ? (
                  <SeatMap
                    hallType={data.seatMap.hallType}
                    rows={data.seatMap.rows}
                    seatsPerRow={data.seatMap.seatsPerRow}
                    seats={data.seatMap.seats}
                    onSeatClick={handleSeatClick}
                    changedSeatIds={changedSeatIds}
                  />
                ) : (
                  <Flex direction="column" align="center" justify="center" gap="3" py="9" role="status">
                    <img src="/img/seats/seat_red_reserved.gif" alt="" width={96} height={96} className="pixelated" />
                    <Text color="gray">Laadin kohti…</Text>
                  </Flex>
                )}
              </Card>
  
              {/* Clicking a free seat already holds it, so the bar lists the held seats and buys them.
                  On phones it sticks to the bottom of the screen while the seat map scrolls past. */}
              <Card size={{ initial: '2', sm: '3' }} asChild>
                <section className="selection-bar" aria-labelledby="selection-heading">
                  <div className="selection-bar-seats">
                    <Text as="p" size="2" id="selection-heading" className="selection-bar-label">Valitud kohad</Text>
                    {!isBuyer ? (
                      <Text as="p" size="2">Kohtade valimiseks logi sisse.</Text>
                    ) : selected.length === 0 ? (
                      <Text as="p" size="2">Vali saaliplaanilt vaba koht.</Text>
                    ) : (
                      <ul className="selection-list">
                        {selected.map((r) => (
                          <li key={r.id} className="selection-chip">
                            <span className="tabular">Rida {rowLabel(r.row)}, koht {r.number}</span>
                            <IconButton
                              size="1"
                              variant="ghost"
                              color="gray"
                              radius="full"
                              disabled={purchasing}
                              aria-label={`Tühista rida ${rowLabel(r.row)}, koht ${r.number}`}
                              onClick={() => void withPending(r.seatId, () => cancel(r.seatId))}
                            >
                              <i className="ti ti-x" aria-hidden="true" />
                            </IconButton>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
  
                  <div className="selection-bar-actions">
                    {!isBuyer ? (
                      <Button size="3" onClick={goToLogin}>Logi sisse</Button>
                    ) : selected.length > 0 && data && (
                      <>
                        {remainingMs !== null && (
                          <span
                            role="timer"
                            aria-label={`Aega jäänud ${formatCountdown(remainingMs)}`}
                            className={remainingMs <= HOLD_WARNING_MS ? 'hold-timer hold-timer--urgent' : 'hold-timer'}
                          >
                            <i className="ti ti-clock" aria-hidden="true" />
                            {formatCountdown(remainingMs)}
                          </span>
                        )}
                        <span className="selection-total tabular">
                          <VisuallyHidden>Kokku </VisuallyHidden>
                          {formatPrice(selected.length * data.event.price)}
                        </span>
                        <Button size="3" loading={purchasing} onClick={() => void purchase()}>
                          Osta
                        </Button>
                      </>
                    )}
                  </div>
                </section>
              </Card>
            </section>
          )}
        </div>
      </Section>
    </Container>
  )
}
