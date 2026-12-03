import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { isEvent, listOf } from '../api/checks.ts'
import { ApiError, apiFetch } from '../api/client.ts'
import { errorMessage } from '../api/errorMessage.ts'
import { AuthProvider } from '../auth/AuthContext.tsx'
import { getSession } from '../auth/session.ts'
import { useSeatSocket } from '../hooks/useSeatSocket.ts'
import { BAD_DATA, fakeApi, session } from './helpers.tsx'

/** The error apiFetch throws for this address. */
const failure = (path: string) =>
  apiFetch(path, { check: listOf(isEvent) }).then(() => { throw new Error('was accepted') }, (err: unknown) => err)

describe('apiFetch', () => {
  it.each([
    ['an HTML page', '<!doctype html><html></html>'],
    ['JSON that is cut off', '[{"id":1,"na'],
  ])('rejects %s sent with status 200', async (_, text) => {
    fakeApi({ 'GET /api/events': { text } })
    expect(errorMessage(await failure('/api/events'))).toBe(BAD_DATA)
  })

  it.each([
    ['null', 'null'],
    ['a list', '[]'],
    ['HTML', '<html>Bad Gateway</html>'],
    ['fields of the wrong type', '{"detail":123,"title":{}}'],
  ])('turns an error whose body is %s into an ApiError with text', async (_, text) => {
    fakeApi({ 'GET /api/events': { status: 409, text } })
    const err = await failure('/api/events')
    expect(err).toBeInstanceOf(ApiError)
    expect(errorMessage(err)).toBe('Päring ebaõnnestus (409)')
  })
})

describe('saved session', () => {
  const valid = session()

  it('accepts a valid one', () => {
    localStorage.setItem('sitsmart.session', JSON.stringify(valid))
    expect(getSession()).toEqual(valid)
  })

  it.each([
    ['not JSON', '{token:'],
    ['null', 'null'],
    ['a list', '[]'],
    ['no token', JSON.stringify({ ...valid, token: undefined })],
    ['a token that is a number', JSON.stringify({ ...valid, token: 5 })],
    ['an unknown role', JSON.stringify({ ...valid, role: 'Superuser' })],
    ['an e-mail that is an object', JSON.stringify({ ...valid, email: { a: 1 } })],
    ['an expiry that is not a date', JSON.stringify({ ...valid, expiresAt: 'homme' })],
  ])('is thrown away when it is %s', (_, raw) => {
    localStorage.setItem('sitsmart.session', raw)
    expect(getSession()).toBeNull()
    expect(localStorage.getItem('sitsmart.session')).toBeNull()
  })
})

describe('useSeatSocket', () => {
  it('ignores messages in the wrong format', () => {
    interface FakeSocket { onmessage?: (e: { data: unknown }) => void }
    const sockets: FakeSocket[] = []
    vi.stubGlobal('WebSocket', class implements FakeSocket {
      onmessage?: FakeSocket['onmessage']
      constructor() { sockets.push(this) }
      send() {}
      close() {}
    })
    localStorage.setItem('sitsmart.session', JSON.stringify(session()))

    const onMessage = vi.fn()
    renderHook(() => useSeatSocket(1, onMessage), {
      wrapper: ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>,
    })
    const receive = (data: unknown) => act(() => sockets[0].onmessage?.({ data }))

    for (const bad of [
      'not json', '', 'null', '[]', '5', new ArrayBuffer(4),
      '{"type":"SeatExploded","eventId":1,"seatId":1}',
      '{"type":"SeatSold","eventId":"1","seatId":1}',
      '{"type":"SeatSold","eventId":1}',
      '{"type":"SeatSold","eventId":2,"seatId":1}',
    ]) receive(bad)
    expect(onMessage).not.toHaveBeenCalled()

    receive('{"type":"SeatSold","eventId":1,"seatId":1}')
    expect(onMessage).toHaveBeenCalledOnce()
  })
})
