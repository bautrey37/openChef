import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { fakeServer, headersOf, json } from './test/fakeServer'

const stored = vi.hoisted(() => new Map<string, string>())

vi.mock('./storage', () => ({
  storage: {
    loadServer: async () => stored.get('server') ?? null,
    saveServer: async (value: string) => void stored.set('server', value),
    loadToken: async () => stored.get('token') ?? null,
    saveToken: async (value: string) => void stored.set('token', value),
    clearToken: async () => void stored.delete('token'),
  },
}))

const pantry = (text: string) => json({ text, updated_at: '2026-11-23T15:00:00Z' })
const token = (value: string, status = 200) =>
  json({ token: value, expires_at: '2026-11-30T15:00:00Z' }, status)

beforeEach(() => stored.clear())

describe('logging in', () => {
  async function logIn(server = '') {
    const user = userEvent.setup()
    if (server) await user.type(await screen.findByLabelText('Server address'), server)
    await user.type(await screen.findByLabelText('Email'), 'me@example.com')
    await user.type(screen.getByLabelText('Password'), 'a long password')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
  }

  it('shows the pantry and stores the token', async () => {
    fakeServer({ 'POST /api/session': () => token('t1', 201), 'GET /api/pantry': () => pantry('rice') })
    render(<App requireServer={false} />)

    await logIn()

    expect(await screen.findByLabelText('Pantry text')).toHaveValue('rice')
    expect(stored.get('token')).toBe('t1')
  })

  it('shows an error for a wrong password', async () => {
    fakeServer({ 'POST /api/session': () => json({ errors: { detail: 'Unauthorized' } }, 401) })
    render(<App requireServer={false} />)

    await logIn()

    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password.')
  })

  it('needs a full server address in the phone app', async () => {
    const fetch = fakeServer({})
    render(<App requireServer />)

    await logIn('kitchen.local')

    expect(await screen.findByRole('alert')).toHaveTextContent('starting with https://')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('remembers the server address', async () => {
    const fetch = fakeServer({
      'POST /api/session': () => token('t1', 201),
      'GET /api/pantry': () => pantry(''),
    })
    render(<App requireServer />)

    await logIn('https://kitchen.example.ts.net')

    await screen.findByLabelText('Pantry text')
    expect(stored.get('server')).toBe('https://kitchen.example.ts.net')
    expect(fetch.mock.calls[0][0]).toBe('https://kitchen.example.ts.net/api/session')
  })
})

describe('a stored session', () => {
  beforeEach(() => stored.set('token', 'old'))

  it('is refreshed on start', async () => {
    const fetch = fakeServer({
      'POST /api/session/refresh': () => token('new'),
      'GET /api/pantry': () => pantry('rice'),
    })
    render(<App requireServer={false} />)

    expect(await screen.findByLabelText('Pantry text')).toHaveValue('rice')
    expect(headersOf(fetch.mock.calls[0][1]!).authorization).toBe('Bearer old')
    expect(stored.get('token')).toBe('new')
  })

  it('is dropped when the server rejects it', async () => {
    fakeServer({ 'POST /api/session/refresh': () => json({ errors: { detail: 'Unauthorized' } }, 401) })
    render(<App requireServer={false} />)

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeInTheDocument()
    expect(stored.has('token')).toBe(false)
  })
})

describe('the pantry', () => {
  beforeEach(() => stored.set('token', 'old'))

  it('saves edits', async () => {
    let body: unknown
    fakeServer({
      'POST /api/session/refresh': () => token('t2'),
      'GET /api/pantry': () => pantry('rice'),
      'PUT /api/pantry': (init) => {
        body = JSON.parse(init.body as string)
        return pantry('rice, oats')
      },
    })
    const user = userEvent.setup()
    render(<App requireServer={false} />)

    await user.type(await screen.findByLabelText('Pantry text'), ', oats')
    expect(screen.getByRole('status')).toHaveTextContent('Unsaved changes')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved'))
    expect(body).toEqual({ text: 'rice, oats' })
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('shows why the server refused the text', async () => {
    fakeServer({
      'POST /api/session/refresh': () => token('t2'),
      'GET /api/pantry': () => pantry('rice'),
      'PUT /api/pantry': () =>
        json({ errors: { text: ['should be at most 20000 character(s)'] } }, 422),
    })
    const user = userEvent.setup()
    render(<App requireServer={false} />)

    await user.type(await screen.findByLabelText('Pantry text'), '!')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText(/should be at most 20000/)).toBeInTheDocument()
  })

  it('offers a retry when the pantry cannot load', async () => {
    let attempts = 0
    fakeServer({
      'POST /api/session/refresh': () => token('t2'),
      'GET /api/pantry': () =>
        ++attempts === 1 ? json({ errors: { detail: 'Internal Server Error' } }, 500) : pantry('rice'),
    })
    const user = userEvent.setup()
    render(<App requireServer={false} />)

    await user.click(await screen.findByRole('button', { name: 'Try again' }))

    expect(await screen.findByLabelText('Pantry text')).toHaveValue('rice')
  })

  it('logs out', async () => {
    const fetch = fakeServer({
      'POST /api/session/refresh': () => token('t2'),
      'GET /api/pantry': () => pantry('rice'),
      'DELETE /api/session': () => new Response(null, { status: 204 }),
    })
    const user = userEvent.setup()
    render(<App requireServer={false} />)

    await user.click(await screen.findByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeInTheDocument()
    expect(stored.has('token')).toBe(false)
    expect(fetch).toHaveBeenCalledWith('/api/session', expect.objectContaining({ method: 'DELETE' }))
  })
})
