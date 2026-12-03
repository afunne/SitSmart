import { describe, expect, it } from 'vitest'
import type { HallType } from '../api/types.ts'
import { defaultEventImage } from '../utils/defaultEventImage.ts'
import { arrivalAdvice, doorsOpenAt } from '../utils/entry.ts'
import * as format from '../utils/format.ts'
import { hallTypeInfo } from '../utils/hallType.ts'

const ISO = '2026-12-14T17:00:00Z'
const BAD_DATES = ['', 'homme', '2026-13-45T99:00:00Z', undefined as unknown as string]

describe('date formatting', () => {
  const formatters = {
    formatDateTime: format.formatDateTime,
    formatDate: format.formatDate,
    formatDay: format.formatDay,
    formatMonthShort: format.formatMonthShort,
    formatTime: format.formatTime,
    formatWeekdayTime: format.formatWeekdayTime,
    formatWeekdayDate: format.formatWeekdayDate,
    formatLongDateTime: format.formatLongDateTime,
  }

  for (const [name, formatter] of Object.entries(formatters)) {
    it(`${name} shows a dash for something that isn't a date`, () => {
      expect(formatter(ISO)).not.toBe('–')
      for (const bad of BAD_DATES) expect(formatter(bad)).toBe('–')
    })
  }

  it('toDateTimeLocal gives an empty field, not NaN-NaN', () => {
    expect(format.toDateTimeLocal(ISO)).toMatch(/^2026-12-1\dT\d\d:00$/)
    for (const bad of BAD_DATES) expect(format.toDateTimeLocal(bad)).toBe('')
  })

  it('fromDateTimeLocal gives null for a date that cannot be sent', () => {
    expect(format.fromDateTimeLocal('2026-12-14T19:00')).toMatch(/Z$/)
    // datetime-local accepts a six-digit year; the API's DateTime doesn't.
    for (const bad of [...BAD_DATES, '12026-12-14T19:00', '+012026-12-14T19:00']) {
      expect(format.fromDateTimeLocal(bad)).toBeNull()
    }
  })

  it('entry times show a dash', () => {
    expect(arrivalAdvice(ISO)).not.toContain('–')
    for (const bad of BAD_DATES) {
      expect(format.formatTime(doorsOpenAt(bad))).toBe('–')
      expect(arrivalAdvice(bad)).toContain('kell –')
    }
  })
})

describe('number formatting', () => {
  it('formatPrice and formatPercent show a dash for something that is not a number', () => {
    expect(format.formatPrice(15)).toContain('15,00')
    expect(format.formatPercent(50)).toContain('50')
    for (const bad of [NaN, Infinity, undefined as unknown as number]) {
      expect(format.formatPrice(bad)).toBe('–')
      expect(format.formatPercent(bad)).toBe('–')
    }
  })

  it('rowLabel is empty for a row that cannot exist', () => {
    expect(format.rowLabel(27)).toBe('AA')
    // Not Infinity: before it was rejected, that was an endless loop, which no test can time out.
    for (const bad of [0, -1, 1.5, NaN, undefined as unknown as number]) expect(format.rowLabel(bad)).toBe('')
  })
})

describe('hall type', () => {
  it('falls back to the theatre for an unknown type', () => {
    expect(hallTypeInfo('Cinema').label).toBe('Kino')
    // "constructor" and "toString" are found on every object.
    for (const bad of ['Circus', '', 'constructor', 'toString'] as string[] as HallType[]) {
      expect(hallTypeInfo(bad).label).toBe('Teater')
      expect(defaultEventImage(bad)).toBe('/img/events/event_default_theatre.gif')
    }
  })
})
