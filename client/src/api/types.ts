// TypeScript types for the API DTOs. ASP.NET serializes properties in camelCase and
// DateTime values as ISO 8601 strings (UTC values end in "Z"), so dates are typed as string.
//
// Every type here matches a DTO in Piletimyyk.Api/Dtos (HallType: Piletimyyk.Api/Models/HallType.cs),
// including a few the client doesn't use yet (MeResponse, UpdateEventRequest), so they stay in sync.

export type Role = 'Admin' | 'Buyer' | 'Controller' | 'Service'

/** ISO 8601 date-time string, e.g. "2026-12-14T17:00:00Z". */
export type IsoDateTime = string

// ---- Auth (Dtos/LoginRequest.cs, LoginResponse.cs, MeResponse.cs) ----

export interface LoginRequest {
  email: string
  password: string
}

/** POST /api/auth/register (Dtos/RegisterRequest.cs). The new account is always a Buyer. */
export interface RegisterRequest {
  email: string
  password: string
  confirmPassword: string
}

/** Extra field of the 400 from POST /api/auth/register: the message per field. */
export interface RegisterValidationProblem {
  errors?: Partial<Record<keyof RegisterRequest, string>>
}

/** Returned by login and register. */
export interface LoginResponse {
  token: string
  email: string
  role: Role
  expiresAt: IsoDateTime
}

export interface MeResponse {
  email: string | null
  role: Role | null
}

// ---- Halls (Models/HallType.cs, Dtos/HallDto.cs, CreateHallRequest.cs, UpdateHallRequest.cs) ----

/** Sent as the name (JsonStringEnumConverter). Labels and pictures per type: utils/hallType.ts. */
export type HallType = 'Theatre' | 'Cinema' | 'Concert' | 'StandUp'

/** The hall's own type is `type`; events and seat maps call the same value `hallType`. */
export interface HallDto {
  id: number
  name: string
  type: HallType
  rows: number
  seatsPerRow: number
  seatCount: number
}

/** Name: 1–100 characters. Rows and seatsPerRow: 1–50. type: Theatre when left out. */
export interface CreateHallRequest {
  name: string
  rows: number
  seatsPerRow: number
  type?: HallType
}

/** Name and type can change; the seat layout is fixed when the hall is created. type left out = unchanged. */
export interface UpdateHallRequest {
  name: string
  type?: HallType
}

// ---- Events (Dtos/EventDto.cs, CreateEventRequest.cs, UpdateEventRequest.cs) ----

export interface EventDto {
  id: number
  name: string
  description: string
  imageUrl: string | null
  startsAt: IsoDateTime
  hallId: number
  hallName: string
  hallType: HallType
  price: number
  totalSeats: number
  status: EventStatus
}

/** Cancelled: an admin cancelled it; its tickets are refunded and nothing can be bought. */
export type EventStatus = 'Active' | 'Cancelled'

/** 200 from POST /api/events/{id}/cancel. */
export interface CancelEventResultDto {
  refundedTickets: number
  refundedTotal: number
}

/** startsAt must be in UTC (e.g. new Date(local).toISOString()) and in the future. */
export interface CreateEventRequest {
  name: string
  description: string
  imageUrl: string | null
  startsAt: IsoDateTime
  hallId: number
  price: number
}

export type UpdateEventRequest = CreateEventRequest

// ---- Seats (Dtos/SeatMapDto.cs, SeatDto.cs, SeatStates.cs) ----

/** 'Mine' = held by an active reservation of the current user. */
export type SeatState = 'Free' | 'Reserved' | 'Sold' | 'Mine'

export interface SeatDto {
  seatId: number
  row: number
  number: number
  state: SeatState
}

/** Seats are ordered by row, then number. */
export interface SeatMapDto {
  eventId: number
  hallName: string
  hallType: HallType
  rows: number
  seatsPerRow: number
  seats: SeatDto[]
}

// ---- Reservations (Dtos/ReservationDto.cs, CreateReservationRequest.cs) ----

export interface CreateReservationRequest {
  seatId: number
}

export interface ReservationDto {
  id: number
  eventId: number
  seatId: number
  row: number
  number: number
  expiresAt: IsoDateTime
}

// ---- Tickets (Dtos/TicketDto.cs) ----

/**
 * Ticket state from the API (Europe/Tallinn days): Active = event today and not scanned,
 * Upcoming = a later day, Used = scanned, Expired = the entry window closed without a scan,
 * Cancelled = the event was cancelled and the ticket refunded.
 */
export type TicketStatus = 'Active' | 'Upcoming' | 'Used' | 'Expired' | 'Cancelled'

/** Returned by POST /api/reservations/{id}/purchase and GET /api/tickets/my. usedAt: null until scanned. */
export interface TicketDto {
  id: number
  code: string
  eventName: string
  startsAt: IsoDateTime
  hallName: string
  row: number
  number: number
  price: number
  purchasedAt: IsoDateTime
  usedAt: IsoDateTime | null
  /** Set when the event was cancelled and the ticket refunded. */
  refundedAt: IsoDateTime | null
  status: TicketStatus
}

/** 202 from POST /api/tickets/{code}/email: the address the ticket went to. */
export interface TicketEmailSentDto {
  email: string
}

// ---- Check-in (Dtos/TicketCheckDto.cs, Dtos/CheckInResultDto.cs) ----

/** What the door would say about a ticket; the first that applies, in this order. */
export type TicketCheckResult = 'Cancelled' | 'AlreadyUsed' | 'TooEarly' | 'Expired' | 'CanEnter'

/**
 * 200 from GET /api/tickets/{code}/check: the ticket is NOT marked as used (404 for an unknown
 * code). message is the same text POST check-in gives for that result. usedAt only with
 * AlreadyUsed, validFrom (doors open) only with TooEarly.
 */
export interface TicketCheckDto {
  code: string
  eventName: string
  hallName: string
  startsAt: IsoDateTime
  row: number
  number: number
  buyerEmail: string
  result: TicketCheckResult
  message: string
  usedAt: IsoDateTime | null
  validFrom: IsoDateTime | null
}

/** 200 from POST /api/tickets/{code}/check-in. usedAt: the moment it was just checked in. */
export interface CheckInResultDto {
  code: string
  eventName: string
  row: number
  number: number
  usedAt: IsoDateTime
}

/**
 * Extra fields in the 409 ProblemDetails of check-in: reason "Cancelled" when the event was
 * cancelled (checked first), otherwise usedAt, when the ticket was first used.
 */
export interface CheckInConflict {
  reason?: 'Cancelled'
  usedAt?: IsoDateTime
}

/**
 * Extra fields of the 422 from POST /api/tickets/{code}/check-in: the ticket is outside the
 * entry window. validFrom (doors open, UTC) only with TooEarly. The message is in "detail".
 */
export interface CheckInRejection {
  reason?: 'TooEarly' | 'Expired'
  validFrom?: IsoDateTime
}

// ---- Admin statistics (Dtos/EventStatsDto.cs) ----

/**
 * GET /api/events/{id}/stats (admin and controller) and GET /api/events/stats (admin only).
 * sold + reserved + free = totalSeats; reserved counts only active holds on unsold seats.
 */
export interface EventStatsDto {
  eventId: number
  name: string
  status: EventStatus
  totalSeats: number
  sold: number
  reserved: number
  free: number
  checkedIn: number
  /** sold / totalSeats × 100, one decimal: 33.3 */
  fillPercent: number
  /** Prices of the tickets that were not refunded. */
  revenue: number
  /** Refunded tickets (all of a cancelled event's tickets) and their prices added up. */
  refunded: number
  refundedTotal: number
}
