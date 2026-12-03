// Display formatting and <input type="datetime-local"> conversion, in Estonian locale.

import type { SeatState } from '../api/types.ts'

/** Shown instead of a date or number that isn't one (Intl would throw, or print "NaN"). */
const NOTHING = '–'

/** The date in this format; NOTHING when iso isn't a valid date. */
function formatIso(iso: string, ...formats: Intl.DateTimeFormat[]): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? NOTHING : formats.map((f) => f.format(date)).join(' ')
}

const dateTimeFormat = new Intl.DateTimeFormat('et-EE', { dateStyle: 'medium', timeStyle: 'short' })
const priceFormat = new Intl.NumberFormat('et-EE', { style: 'currency', currency: 'EUR' })

/** "23. nov 2026, 19:00" in the browser's time zone. */
export function formatDateTime(iso: string): string {
  return formatIso(iso, dateTimeFormat)
}

const dateFormat = new Intl.DateTimeFormat('et-EE', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** "04.12.2026" in the browser's time zone. */
export function formatDate(iso: string): string {
  return formatIso(iso, dateFormat)
}

const dayFormat = new Intl.DateTimeFormat('et-EE', { day: '2-digit' })
const monthShortFormat = new Intl.DateTimeFormat('et-EE', { month: 'short' })

/** "04" in the browser's time zone. */
export function formatDay(iso: string): string {
  return formatIso(iso, dayFormat)
}

/** "dets" in the browser's time zone (shown in capitals with CSS). */
export function formatMonthShort(iso: string): string {
  return formatIso(iso, monthShortFormat)
}

const timeFormat = new Intl.DateTimeFormat('et-EE', { timeStyle: 'short' })

/** "19:00" in the browser's time zone. */
export function formatTime(iso: string): string {
  return formatIso(iso, timeFormat)
}

// Estonian short weekdays are one letter: E T K N R L P.
const weekdayShortFormat = new Intl.DateTimeFormat('et-EE', { weekday: 'short' })

/** "L 19:00" (short weekday and time) in the browser's time zone. */
export function formatWeekdayTime(iso: string): string {
  return formatIso(iso, weekdayShortFormat, timeFormat)
}

const dayMonthFormat = new Intl.DateTimeFormat('et-EE', { day: '2-digit', month: '2-digit' })

/** "L 28.11" (short weekday, day and month) in the browser's time zone. */
export function formatWeekdayDate(iso: string): string {
  return formatIso(iso, weekdayShortFormat, dayMonthFormat)
}

const longDateFormat = new Intl.DateTimeFormat('et-EE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

/** "Laupäev, 28. november 2026 · 19:00" in the browser's time zone; capitalized, as it starts a line. */
export function formatLongDateTime(iso: string): string {
  const day = formatIso(iso, longDateFormat)
  return day === NOTHING ? NOTHING : `${day.charAt(0).toUpperCase()}${day.slice(1)} · ${formatTime(iso)}`
}

/** "15,00 €" */
export function formatPrice(price: number): string {
  return Number.isFinite(price) ? priceFormat.format(price) : NOTHING
}

/** 1 → "1 pilet", 3 → "3 piletit" */
export function formatTicketCount(count: number): string {
  return `${count} ${count === 1 ? 'pilet' : 'piletit'}`
}

const percentFormat = new Intl.NumberFormat('et-EE', { style: 'percent', maximumFractionDigits: 1 })

/** A percentage given as 0–100, e.g. 33.3 → "33,3%" */
export function formatPercent(percent: number): string {
  return Number.isFinite(percent) ? percentFormat.format(percent / 100) : NOTHING
}

/** Row number as shown in the hall: 1 → "A", 26 → "Z", 27 → "AA" (halls have up to 50 rows). Empty when
    it isn't a whole number (Infinity would loop forever). */
export function rowLabel(row: number): string {
  if (!Number.isInteger(row)) return ''
  let label = ''
  for (let n = row; n > 0; n = Math.floor((n - 1) / 26)) {
    label = String.fromCharCode(65 + ((n - 1) % 26)) + label
  }
  return label
}

/** A seat's state in words, for its aria-label and for live announcements. */
export const SEAT_STATE_TEXT: Record<SeatState, string> = {
  Free: 'vaba',
  Mine: 'sinu valik',
  Reserved: 'broneeritud',
  Sold: 'müüdud',
}

/** "Rida C, koht 5": how a seat is named to screen readers (the same row letter as on screen). */
export function seatName(row: number, number: number): string {
  return `Rida ${rowLabel(row)}, koht ${number}`
}

const pad = (value: number) => String(value).padStart(2, '0')

/** UTC ISO string → "YYYY-MM-DDTHH:mm" in local time, the value format of datetime-local inputs;
    '' (an empty input) when it isn't a date. */
export function toDateTimeLocal(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** "YYYY-MM-DDTHH:mm" (local time, as datetime-local gives it) → UTC ISO string for the API; null when it
    isn't a date, or its year has more than four digits (the input allows six, the API four). */
export function fromDateTimeLocal(value: string): string | null {
  // Date parses a date-time string without an offset as local time.
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  const iso = date.toISOString()
  return /^\d{4}-/.test(iso) ? iso : null
}
