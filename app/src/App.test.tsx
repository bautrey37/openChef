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

const DEFAULT_SETTINGS = {
  household_size: 2,
  equipment: [],
  updated_at: null,
}

beforeEach(() => {
  stored.clear()
  localStorage.clear()
})

async function openPantry(user = userEvent.setup()) {
  await user.click(await screen.findByRole('button', { name: 'Pantry' }))
  return user
}

describe('logging in', () => {
  async function logIn(server = '') {
    const user = userEvent.setup()
    if (server) await user.type(await screen.findByLabelText('Server address'), server)
    await user.click(await screen.findByRole('button', { name: 'Log in' }))
  }

  it('opens the Cook tab and stores the token', async () => {
    fakeServer({ 'POST /api/session/tailscale': () => token('t1', 201), 'GET /api/pantry': () => pantry('rice') })
    render(<App requireServer={false} />)

    await logIn()

    expect(await screen.findByRole('heading', { name: 'What can I cook?' })).toBeInTheDocument()
    expect(stored.get('token')).toBe('t1')
  })

  it('shows an error for an unknown Tailscale login', async () => {
    fakeServer({ 'POST /api/session/tailscale': () => json({ errors: { detail: 'Unauthorized' } }, 401) })
    render(<App requireServer={false} />)

    await logIn()

    expect(await screen.findByRole('alert')).toHaveTextContent("doesn't know your Tailscale login")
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
      'POST /api/session/tailscale': () => token('t1', 201),
      'GET /api/pantry': () => pantry(''),
    })
    render(<App requireServer />)

    await logIn('https://kitchen.example.ts.net')

    await screen.findByRole('heading', { name: 'What can I cook?' })
    expect(stored.get('server')).toBe('https://kitchen.example.ts.net')
    expect(fetch.mock.calls[0][0]).toBe('https://kitchen.example.ts.net/api/session/tailscale')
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

    await openPantry()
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
    render(<App requireServer={false} />)
    const user = await openPantry()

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
    render(<App requireServer={false} />)
    const user = await openPantry()

    await user.type(await screen.findByLabelText('Pantry text'), '!')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText(/should be at most 20000/)).toBeInTheDocument()
  })

  it('offers a retry when the pantry cannot load', async () => {
    let failing = true
    fakeServer({
      'POST /api/session/refresh': () => token('t2'),
      'GET /api/pantry': () =>
        failing ? json({ errors: { detail: 'Internal Server Error' } }, 500) : pantry('rice'),
    })
    render(<App requireServer={false} />)
    const user = await openPantry()

    const retry = await screen.findByRole('button', { name: 'Try again' })
    failing = false
    await user.click(retry)

    expect(await screen.findByLabelText('Pantry text')).toHaveValue('rice')
  })

  it('logs out', async () => {
    const fetch = fakeServer({
      'POST /api/session/refresh': () => token('t2'),
      'GET /api/pantry': () => pantry('rice'),
      'GET /api/settings': () => json(DEFAULT_SETTINGS),
      'DELETE /api/session': () => new Response(null, { status: 204 }),
    })
    const user = userEvent.setup()
    render(<App requireServer={false} />)

    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    expect(localStorage.getItem('openchef.cook')).not.toBeNull()
    await user.click(await screen.findByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeInTheDocument()
    expect(stored.has('token')).toBe(false)
    expect(localStorage.getItem('openchef.cook')).toBeNull()
    expect(fetch).toHaveBeenCalledWith('/api/session', expect.objectContaining({ method: 'DELETE' }))
  })
})

describe('settings', () => {
  beforeEach(() => stored.set('token', 'old'))

  function settingsServer(put: (body: Record<string, unknown>) => Response) {
    const bodies: Record<string, unknown>[] = []
    fakeServer({
      'POST /api/session/refresh': () => token('t2'),
      'GET /api/pantry': () => pantry('rice'),
      'GET /api/settings': () => json(DEFAULT_SETTINGS),
      'PUT /api/settings': (init) => {
        const body = JSON.parse(init.body as string)
        bodies.push(body)
        return put(body)
      },
    })
    return bodies
  }

  const saved = (body: Record<string, unknown>) =>
    json({ ...DEFAULT_SETTINGS, ...body, updated_at: '2026-11-25T18:00:00Z' })

  async function openSettings() {
    const user = userEvent.setup()
    render(<App requireServer={false} />)
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    await screen.findByRole('heading', { name: 'Household' })
    return user
  }

  it('saves a household size change on its own', async () => {
    const bodies = settingsServer(saved)
    const user = await openSettings()

    await user.click(screen.getByRole('button', { name: 'More people' }))

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved'))
    expect(bodies).toEqual([{ household_size: 3 }])
    expect(screen.getByText('Cooking for 3 people')).toBeInTheDocument()
  })

  it('saves equipment in a fixed order', async () => {
    const bodies = settingsServer(saved)
    const user = await openSettings()

    await user.click(screen.getByLabelText('Stovetop'))
    await waitFor(() => expect(bodies).toHaveLength(1))
    await user.click(screen.getByLabelText('Oven'))

    await waitFor(() => expect(bodies).toHaveLength(2))
    expect(bodies[1]).toEqual({ equipment: ['oven', 'stovetop'] })
  })

  it('reverts a refused change and says why', async () => {
    settingsServer(() =>
      json({ errors: { household_size: ['must be less than or equal to 20'] } }, 422),
    )
    const user = await openSettings()

    await user.click(screen.getByRole('button', { name: 'More people' }))

    expect(await screen.findByText(/household size must be less than or equal to 20/)).toBeInTheDocument()
    expect(screen.getByText('Cooking for 2 people')).toBeInTheDocument()
  })

  it('keeps unsaved pantry text while on another tab', async () => {
    settingsServer(saved)
    render(<App requireServer={false} />)
    const user = await openPantry()

    await user.type(await screen.findByLabelText('Pantry text'), ', oats')
    await user.click(screen.getByRole('button', { name: 'Settings' }))
    await user.click(screen.getByRole('button', { name: 'Pantry' }))

    expect(screen.getByLabelText('Pantry text')).toHaveValue('rice, oats')
  })
})
