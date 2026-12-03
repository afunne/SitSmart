import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import AdminEvents from '../pages/admin/AdminEvents.tsx'
import AdminHalls from '../pages/admin/AdminHalls.tsx'
import Controller from '../pages/Controller.tsx'
import Login from '../pages/Login.tsx'
import Register from '../pages/Register.tsx'
import { BAD_DATA, event, fakeApi, hall, renderPage, session, stats } from './helpers.tsx'

/** Types each value into the field with that label; '' leaves it empty. */
async function fill(fields: Record<string, string>) {
  for (const [label, value] of Object.entries(fields)) {
    const input = await screen.findByLabelText(label)
    await userEvent.clear(input)
    if (value) await userEvent.type(input, value)
  }
}

const submit = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))

describe('Login', () => {
  const right = { 'E-post': 'buyer@sitsmart.ee', 'Parool': 'Buyer123!' }

  it('logs in with the right data', async () => {
    fakeApi({ 'POST /api/auth/login': { json: session() } })
    renderPage(<Login />, { path: '/login' })
    await fill(right)
    await submit('Logi sisse')
    expect(await screen.findByText('mujal')).toBeTruthy()
  })

  it.each([
    ['an e-mail without @', { ...right, 'E-post': 'buyer' }],
    ['an empty e-mail', { ...right, 'E-post': '' }],
    ['an empty password', { ...right, 'Parool': '' }],
  ])('does not send %s', async (_, fields) => {
    const api = fakeApi({})
    renderPage(<Login />, { path: '/login' })
    await fill(fields)
    await submit('Logi sisse')
    expect(api).not.toHaveBeenCalled()
  })

  it.each([
    ['an empty object', {}],
    ['null', null],
    ['an unknown role', { ...session(), role: 'Superuser' }],
    ['a token that is a number', { ...session(), token: 5 }],
  ])('rejects %s as the answer', async (_, json) => {
    fakeApi({ 'POST /api/auth/login': { json } })
    renderPage(<Login />, { path: '/login' })
    await fill(right)
    await submit('Logi sisse')
    expect((await screen.findByRole('alert')).textContent).toContain(BAD_DATA)
    expect(localStorage.getItem('sitsmart.session')).toBeNull()
  })
})

describe('Register', () => {
  const right = { 'E-post': 'uus@sitsmart.ee', 'Parool': 'Uus12345', 'Parool uuesti': 'Uus12345' }

  it('creates an account with the right data', async () => {
    fakeApi({ 'POST /api/auth/register': { status: 201, json: session() } })
    renderPage(<Register />, { path: '/register' })
    await fill(right)
    await submit('Loo konto')
    expect(await screen.findByText('Konto loodud!')).toBeTruthy()
  })

  it.each([
    ['no e-mail', { ...right, 'E-post': '' }, 'E-post on kohustuslik.'],
    ['an e-mail without a domain', { ...right, 'E-post': 'uus@' }, 'Sisesta kehtiv e-posti aadress (nt nimi@näide.ee).'],
    ['an e-mail with a control character', { ...right, 'E-post': 'a\u0001b@sitsmart.ee' }, 'Sisesta kehtiv e-posti aadress (nt nimi@näide.ee).'],
    ['a short password', { ...right, 'Parool': 'a1', 'Parool uuesti': 'a1' }, 'Parool peab olema vähemalt 8 märki.'],
    ['a password without a number', { ...right, 'Parool': 'abcdefgh', 'Parool uuesti': 'abcdefgh' }, 'Parool peab sisaldama vähemalt üht tähte ja üht numbrit.'],
    ['different passwords', { ...right, 'Parool uuesti': 'Uus54321' }, 'Paroolid ei kattu.'],
  ])('does not send %s', async (_, fields, message) => {
    const api = fakeApi({})
    renderPage(<Register />, { path: '/register' })
    await fill(fields)
    await submit('Loo konto')
    expect(await screen.findByText(message)).toBeTruthy()
    expect(api).not.toHaveBeenCalled()
  })

  it.each([
    ['a list', ['halb']],
    ['text', 'halb'],
    ['objects', { email: { et: 'halb' } }],
    ['an unknown field', { role: 'halb' }],
  ])('survives a 400 whose "errors" is %s', async (_, errors) => {
    fakeApi({ 'POST /api/auth/register': { status: 400, json: { errors } } })
    renderPage(<Register />, { path: '/register' })
    await fill(right)
    await submit('Loo konto')
    expect((await screen.findByRole('alert')).textContent).toContain('Kontrolli andmeid')
  })
})

describe('AdminHalls: new hall', () => {
  const right = { 'Nimi': 'Uus saal', 'Ridu': '3', 'Kohti reas': '4' }

  it('adds a hall with the right data', async () => {
    fakeApi({ 'GET /api/halls': { json: [hall] }, 'POST /api/halls': { status: 201, json: { ...hall, id: 2, name: 'Uus saal' } } })
    renderPage(<AdminHalls />, { role: 'Admin' })
    await submit('Lisa saal')
    await fill(right)
    await submit('Lisa saal')
    expect(await screen.findByText('Saal lisatud')).toBeTruthy()
  })

  it.each([
    ['no name', { ...right, 'Nimi': '' }],
    ['0 rows', { ...right, 'Ridu': '0' }],
    ['51 rows', { ...right, 'Ridu': '51' }],
    ['half a row', { ...right, 'Ridu': '1.5' }],
    ['letters as seats', { ...right, 'Kohti reas': 'neli' }],
  ])('does not send %s', async (_, fields) => {
    const api = fakeApi({ 'GET /api/halls': { json: [hall] } })
    renderPage(<AdminHalls />, { role: 'Admin' })
    await submit('Lisa saal')
    await fill(fields)
    await submit('Lisa saal')
    expect(api.mock.calls.filter(([, init]) => init?.method === 'POST')).toEqual([])
  })

  it('rejects a broken answer and keeps the dialog open', async () => {
    fakeApi({ 'GET /api/halls': { json: [hall] }, 'POST /api/halls': { status: 201, json: {} } })
    renderPage(<AdminHalls />, { role: 'Admin' })
    await submit('Lisa saal')
    await fill(right)
    await submit('Lisa saal')
    expect(await screen.findByText(BAD_DATA)).toBeTruthy()
    expect(screen.getByRole('dialog')).toBeTruthy()
  })
})

describe('AdminEvents: new event', () => {
  const right = { 'Nimi': 'Uus üritus', 'Algus': '2030-01-01T19:00', 'Hind (€)': '10', 'Pildi URL (valikuline)': '' }

  it('adds an event with the right data', async () => {
    fakeApi({
      'GET /api/events': { json: [event] },
      'GET /api/halls': { json: [hall] },
      'POST /api/events': { status: 201, json: event },
    })
    renderPage(<AdminEvents />, { role: 'Admin' })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Lisa üritus' }).hasAttribute('disabled')).toBe(false))
    await submit('Lisa üritus')
    await fill(right)
    await submit('Lisa üritus')
    expect(await screen.findByText('Üritus lisatud')).toBeTruthy()
  })

  it.each([
    ['no name', { ...right, 'Nimi': '' }],
    ['no start', { ...right, 'Algus': '' }],
    ['a start in the past', { ...right, 'Algus': '2001-01-01T19:00' }],
    ['a negative price', { ...right, 'Hind (€)': '-1' }],
    ['a price with 3 decimals', { ...right, 'Hind (€)': '1.005' }],
    ['a picture that is not a URL', { ...right, 'Pildi URL (valikuline)': 'pilt' }],
  ])('does not send %s', async (_, fields) => {
    const api = fakeApi({ 'GET /api/events': { json: [event] }, 'GET /api/halls': { json: [hall] } })
    renderPage(<AdminEvents />, { role: 'Admin' })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Lisa üritus' }).hasAttribute('disabled')).toBe(false))
    await submit('Lisa üritus')
    await fill(fields)
    await submit('Lisa üritus')
    expect(api.mock.calls.filter(([, init]) => init?.method === 'POST')).toEqual([])
  })
})

describe('Controller', () => {
  const others = { 'GET /api/events': { json: [event] }, 'GET /api/events/1/stats': { json: stats } }
  const CHECK_IN = 'POST /api/tickets/ABC/check-in'
  const checked = { code: 'ABC', eventName: 'Proovikontsert', row: 1, number: 1, usedAt: '2026-12-14T17:00:00Z' }

  const check = async (reply: { status?: number; json?: unknown }) => {
    const api = fakeApi({ ...others, [CHECK_IN]: reply })
    renderPage(<Controller />, { role: 'Controller' })
    await fill({ 'või sisesta kood': 'abc' })
    await submit('Kontrolli')
    return api
  }

  it('lets a valid ticket in', async () => {
    await check({ json: checked })
    expect(await screen.findByText('Lubatud')).toBeTruthy()
  })

  it('does not send an empty code', async () => {
    const api = fakeApi(others)
    renderPage(<Controller />, { role: 'Controller' })
    await fill({ 'või sisesta kood': '   ' })
    await submit('Kontrolli')
    expect(api.mock.calls.filter(([, init]) => init?.method === 'POST')).toEqual([])
  })

  it.each([
    ['an empty object', {}],
    ['null', null],
    ['a time that is not a date', { ...checked, usedAt: 'praegu' }],
    ['a row that is text', { ...checked, row: 'A' }],
  ])('never says "Lubatud" when the answer is %s', async (_, json) => {
    await check({ json })
    expect(await screen.findByText(BAD_DATA)).toBeTruthy()
    expect(screen.queryByText('Lubatud')).toBeNull()
  })

  it.each([
    ['a time that is not a date', { usedAt: 'eile' }],
    ['a time that is an object', { usedAt: {} }],
    ['a list', []],
  ])('survives a 409 with %s', async (_, json) => {
    await check({ status: 409, json })
    expect(await screen.findByText('Juba kasutatud')).toBeTruthy()
  })
})
