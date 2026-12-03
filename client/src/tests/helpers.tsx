import { Theme } from '@radix-ui/themes'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { Toaster } from 'sonner'
import { vi } from 'vitest'
import type { EventDto, EventStatsDto, HallDto, LoginResponse, Role, SeatMapDto, TicketDto } from '../api/types.ts'
import { AuthProvider } from '../auth/AuthContext.tsx'

/** What the app says when the API's answer isn't what it should be. */
export const BAD_DATA = 'Server saatis vigased andmed. Proovi hiljem uuesti.'

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString()

// ---- Valid answers; the tests break them one field at a time ----

export const session = (role: Role = 'Buyer'): LoginResponse => ({
  token: 'test-token', email: 'buyer@sitsmart.ee', role, expiresAt: inDays(1),
})

export const event: EventDto = {
  id: 1, name: 'Proovikontsert', description: '', imageUrl: null, startsAt: inDays(3), hallId: 1,
  hallName: 'Suur saal', hallType: 'Concert', price: 12.5, totalSeats: 2, status: 'Active',
}

export const hall: HallDto = { id: 1, name: 'Suur saal', type: 'Concert', rows: 1, seatsPerRow: 2, seatCount: 2 }

export const seatMap: SeatMapDto = {
  eventId: 1, hallName: 'Suur saal', hallType: 'Concert', rows: 1, seatsPerRow: 2,
  seats: [{ seatId: 1, row: 1, number: 1, state: 'Free' }, { seatId: 2, row: 1, number: 2, state: 'Sold' }],
}

export const ticket: TicketDto = {
  id: 1, code: 'K7QM2XWD9TPA', eventName: 'Proovikontsert', startsAt: inDays(3), hallName: 'Suur saal', row: 1, number: 1,
  price: 12.5, purchasedAt: inDays(-1), usedAt: null, refundedAt: null, status: 'Upcoming',
}

export const stats: EventStatsDto = {
  eventId: 1, name: 'Proovikontsert', status: 'Active', totalSeats: 2, sold: 1, reserved: 0, free: 1,
  checkedIn: 0, fillPercent: 50, revenue: 12.5, refunded: 0, refundedTotal: 0,
}

// ---- The fake API ----

interface Reply {
  status?: number
  /** Sent as JSON. */
  json?: unknown
  /** Sent as it is, instead of json. */
  text?: string
  /** Content-Type; the browser reads a Blob's type from it. */
  type?: string
}

/**
 * Replaces fetch. Keys are "METHOD /path"; an address that isn't listed answers 404.
 * Returns the mock, so a test can check that nothing was sent.
 */
export function fakeApi(replies: Record<string, Reply>) {
  const mock = vi.fn(async (path: RequestInfo | URL, init?: RequestInit) => {
    const { status = 200, json, text, type = 'application/json' } = replies[`${init?.method ?? 'GET'} ${String(path)}`] ?? { status: 404, text: '' }
    return new Response(text ?? JSON.stringify(json), { status, headers: { 'Content-Type': type } })
  })
  vi.stubGlobal('fetch', mock)
  return mock
}

/** Renders one page at its address, logged in when role is given. */
export function renderPage(element: ReactNode, { path = '/', at = path, role }: { path?: string; at?: string; role?: Role } = {}) {
  if (role) localStorage.setItem('sitsmart.session', JSON.stringify(session(role)))
  return render(
    <Theme>
      <AuthProvider>
        <MemoryRouter initialEntries={[at]}>
          <Routes>
            <Route path={path} element={element} />
            <Route path="*" element={<p>mujal</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
      <Toaster />
    </Theme>,
  )
}
