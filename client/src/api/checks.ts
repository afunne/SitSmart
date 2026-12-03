// Runtime checks of the API's answers. types.ts only describes them to the compiler; without a check,
// one wrong field (a null list, a date that isn't one) would crash the page that renders it.
// apiFetch runs them (option `check`) and throws InvalidResponseError when the answer doesn't fit.

import type {
  CancelEventResultDto,
  CheckInResultDto,
  EventDto,
  EventStatsDto,
  HallDto,
  HallType,
  LoginResponse,
  ReservationDto,
  SeatDto,
  SeatMapDto,
  TicketDto,
  TicketEmailSentDto,
} from './types.ts'

export type Check<T> = (value: unknown) => value is T

/** Far above any real hall (HallService allows 50), but drawing this many seats still works. */
const MAX_HALL_SIDE = 1000

const text: Check<string> = (value) => typeof value === 'string'
/** JSON can hold 1e999, which parses to Infinity. */
const num: Check<number> = (value): value is number => Number.isFinite(value)
/** A row or seat number: 1, 2, 3… */
const position: Check<number> = (value): value is number => Number.isInteger(value) && (value as number) >= 1
const hallSide: Check<number> = (value): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_HALL_SIDE
const isoDate: Check<string> = (value): value is string => typeof value === 'string' && !Number.isNaN(Date.parse(value))
/** Any name: one this client doesn't know yet is shown as a theatre (utils/hallType.ts). */
const hallType: Check<HallType> = (value): value is HallType => typeof value === 'string'

const nullable = <T>(check: Check<T>): Check<T | null> => (value): value is T | null => value === null || check(value)

const oneOf = <T extends string>(...allowed: T[]): Check<T> => (value): value is T => allowed.includes(value as T)

/** An object with at least these fields. The compiler makes sure every field of T has a check. */
const shape = <T extends object>(fields: { [K in keyof T]-?: Check<T[K]> }): Check<T> => (value): value is T =>
  typeof value === 'object' && value !== null
  && (Object.keys(fields) as (keyof T)[]).every((key) => fields[key]((value as T)[key]))

export const listOf = <T>(check: Check<T>): Check<T[]> => (value): value is T[] => Array.isArray(value) && value.every(check)

const eventStatus = oneOf('Active', 'Cancelled')

export const isLoginResponse = shape<LoginResponse>({
  token: (value): value is string => typeof value === 'string' && value !== '',
  email: text,
  role: oneOf('Admin', 'Buyer', 'Controller', 'Service'),
  expiresAt: isoDate,
})

export const isHall = shape<HallDto>({
  id: num, name: text, type: hallType, rows: num, seatsPerRow: num, seatCount: num,
})

export const isEvent = shape<EventDto>({
  id: num, name: text, description: text, imageUrl: nullable(text), startsAt: isoDate, hallId: num,
  hallName: text, hallType, price: num, totalSeats: num, status: eventStatus,
})

export const isCancelEventResult = shape<CancelEventResultDto>({ refundedTickets: num, refundedTotal: num })

const isSeat = shape<SeatDto>({
  seatId: num, row: position, number: position, state: oneOf('Free', 'Reserved', 'Sold', 'Mine'),
})

export const isSeatMap = shape<SeatMapDto>({
  eventId: num, hallName: text, hallType, rows: hallSide, seatsPerRow: hallSide, seats: listOf(isSeat),
})

export const isReservation = shape<ReservationDto>({
  id: num, eventId: num, seatId: num, row: position, number: position, expiresAt: isoDate,
})

export const isTicket = shape<TicketDto>({
  id: num, code: text, eventName: text, startsAt: isoDate, hallName: text, row: position, number: position,
  price: num, purchasedAt: isoDate, usedAt: nullable(isoDate), refundedAt: nullable(isoDate),
  status: oneOf('Active', 'Upcoming', 'Used', 'Expired', 'Cancelled'),
})

export const isTicketEmailSent = shape<TicketEmailSentDto>({ email: text })

export const isCheckInResult = shape<CheckInResultDto>({
  code: text, eventName: text, row: position, number: position, usedAt: isoDate,
})

export const isEventStats = shape<EventStatsDto>({
  eventId: num, name: text, status: eventStatus, totalSeats: num, sold: num, reserved: num, free: num,
  checkedIn: num, fillPercent: num, revenue: num, refunded: num, refundedTotal: num,
})
