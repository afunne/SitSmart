// Entry times shown to buyers and controllers. The API enforces the real window (CheckInOptions).

import { formatTime } from './format.ts'

/** Same as CheckIn:OpensMinutesBefore in the API's appsettings.json. */
export const DOORS_OPEN_MINUTES_BEFORE = 60

/** How early buyers are asked to come. */
export const ARRIVE_MINUTES_BEFORE = 15

/** '' when iso isn't a date; formatTime shows that as a dash. */
function minutesBefore(iso: string, minutes: number): string {
  const start = Date.parse(iso)
  return Number.isNaN(start) ? '' : new Date(start - minutes * 60_000).toISOString()
}

/** When the doors open for an event starting at startsAt (ISO). */
export function doorsOpenAt(startsAt: string): string {
  return minutesBefore(startsAt, DOORS_OPEN_MINUTES_BEFORE)
}

/** "Soovitame saabuda 15 minutit enne algust (kell 18:45)." */
export function arrivalAdvice(startsAt: string): string {
  const time = formatTime(minutesBefore(startsAt, ARRIVE_MINUTES_BEFORE))
  return `Soovitame saabuda ${ARRIVE_MINUTES_BEFORE} minutit enne algust (kell ${time}).`
}
