import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import type { Role } from '../api/types.ts'
import RequireRole from '../auth/RequireRole.tsx'
import TicketCard from '../components/TicketCard.tsx'
import AdminEvents from '../pages/admin/AdminEvents.tsx'
import AdminHalls from '../pages/admin/AdminHalls.tsx'
import AdminStats from '../pages/admin/AdminStats.tsx'
import EventDetail from '../pages/EventDetail.tsx'
import Events from '../pages/Events.tsx'
import MyTickets from '../pages/MyTickets.tsx'
import { BAD_DATA, event, fakeApi, hall, renderPage, seatMap, stats, ticket } from './helpers.tsx'

interface PageTest {
  name: string
  page: ReactNode
  path?: string
  at?: string
  role?: Role
  /** The page's other requests, answered correctly. */
  others?: Record<string, { json: unknown }>
  request: string
  /** The right answer, and text the page shows then. */
  good: unknown
  shows: string
  bad: Record<string, unknown>
}

const notAList = { 'null': null, 'an object instead of a list': {}, 'a list of nulls': [null], 'text': 'tere' }

const pages: PageTest[] = [
  {
    name: 'Events', page: <Events />, request: 'GET /api/events', good: [event], shows: 'Proovikontsert',
    bad: {
      ...notAList,
      'a start that is not a date': [{ ...event, startsAt: 'homme' }],
      'a price that is text': [{ ...event, price: 'tasuta' }],
      'a name that is an object': [{ ...event, name: { et: 'Kontsert' } }],
    },
  },
  {
    name: 'EventDetail (event)', page: <EventDetail />, path: '/events/:id', at: '/events/1',
    others: { 'GET /api/events/1/seats': { json: seatMap } },
    request: 'GET /api/events/1', good: event, shows: 'Proovikontsert',
    bad: { 'null': null, 'a list': [event], 'a start that is not a date': { ...event, startsAt: 'homme' }, 'no name': { ...event, name: undefined } },
  },
  {
    name: 'EventDetail (seat map)', page: <EventDetail />, path: '/events/:id', at: '/events/1',
    others: { 'GET /api/events/1': { json: event } },
    request: 'GET /api/events/1/seats', good: seatMap, shows: 'Vali koht',
    bad: {
      'null': null,
      'no seats': { ...seatMap, seats: undefined },
      'a seat in an unknown state': { ...seatMap, seats: [{ ...seatMap.seats[0], state: 'Broken' }] },
      'a negative number of rows': { ...seatMap, rows: -1 },
      'more rows than any hall has': { ...seatMap, rows: 5_000_000_000 },
    },
  },
  {
    name: 'MyTickets', page: <MyTickets />, role: 'Buyer', request: 'GET /api/tickets/my', good: [ticket], shows: 'K7QM2XWD9TPA',
    bad: {
      ...notAList,
      'an unknown status': [{ ...ticket, status: 'Lost' }],
      'a start that is not a date': [{ ...ticket, startsAt: 'homme' }],
      'a code that is a number': [{ ...ticket, code: 123 }],
    },
  },
  {
    name: 'AdminHalls', page: <AdminHalls />, role: 'Admin', request: 'GET /api/halls', good: [hall], shows: 'Suur saal',
    bad: { ...notAList, 'rows that are text': [{ ...hall, rows: 'kolm' }], 'a name that is an object': [{ ...hall, name: {} }] },
  },
  {
    name: 'AdminEvents', page: <AdminEvents />, role: 'Admin', others: { 'GET /api/halls': { json: [hall] } },
    request: 'GET /api/events', good: [event], shows: 'Proovikontsert',
    bad: { ...notAList, 'a start that is not a date': [{ ...event, startsAt: 'homme' }] },
  },
  {
    name: 'AdminStats', page: <AdminStats />, role: 'Admin', others: { 'GET /api/events': { json: [event] } },
    request: 'GET /api/events/stats', good: [stats], shows: 'Ürituste täituvus',
    bad: { ...notAList, 'a sold count that is text': [{ ...stats, sold: 'palju' }], 'revenue that is null': [{ ...stats, revenue: null }] },
  },
]

describe.each(pages)('$name', ({ page, path, at, role, others, request, good, shows, bad }) => {
  it('shows the right data', async () => {
    fakeApi({ ...others, [request]: { json: good } })
    renderPage(page, { path, at, role })
    expect((await screen.findAllByText(shows)).length).toBeGreaterThan(0)
    expect(screen.queryByText(BAD_DATA)).toBeNull()
  })

  it.each(Object.entries(bad))('rejects %s', async (_, json) => {
    fakeApi({ ...others, [request]: { json } })
    renderPage(page, { path, at, role })
    expect((await screen.findByRole('alert')).textContent).toContain(BAD_DATA)
  })
})

describe('TicketCard', () => {
  it('shows an error instead of a QR code that is not a picture', async () => {
    fakeApi({ 'GET /api/tickets/K7QM2XWD9TPA/qr': { text: '<!doctype html>', type: 'text/html' } })
    renderPage(<TicketCard ticket={ticket} />)
    expect(await screen.findByText('QR-koodi ei õnnestunud laadida.')).toBeTruthy()
  })

  it.each([['an empty object', {}], ['null', null], ['an address that is a list', { email: ['a@b.ee'] }]])(
    'does not say the ticket was e-mailed when the answer is %s',
    async (_, json) => {
      fakeApi({ 'POST /api/tickets/K7QM2XWD9TPA/email': { status: 202, json } })
      renderPage(<TicketCard ticket={ticket} />)
      await userEvent.click(screen.getByRole('button', { name: 'Saada e-postile' }))
      expect(await screen.findByText(BAD_DATA)).toBeTruthy()
      expect(screen.queryByText(/Pilet saadeti/)).toBeNull()
    },
  )
})

describe('addresses', () => {
  it.each(['abc', '-1', '0', '1.5', '1e999', '%20'])('EventDetail does not ask the API for event "%s"', async (id) => {
    const api = fakeApi({})
    renderPage(<EventDetail />, { path: '/events/:id', at: `/events/${id}` })
    expect((await screen.findByRole('alert')).textContent).toContain('Üritust ei leitud.')
    expect(api).not.toHaveBeenCalled()
  })

  it('RequireRole keeps out a saved session with an unknown role', () => {
    localStorage.setItem('sitsmart.session', JSON.stringify({ token: 'x', email: 'a@b.ee', role: 'admin', expiresAt: '2999-01-01T00:00:00Z' }))
    renderPage(<RequireRole roles={['Admin']}><p>salajane</p></RequireRole>)
    expect(screen.queryByText('salajane')).toBeNull()
  })
})
