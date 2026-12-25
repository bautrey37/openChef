import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { goBack } from './back'
import { emptySession } from './cook/session'
import { fakeServer, headersOf, json } from './test/fakeServer'
import { casserole } from './test/recipes'
import { recognition, stubSpeech } from './test/speech'

const stored = vi.hoisted(() => new Map<string, string>())

vi.mock('./storage', () => ({
  storage: {
    loadServer: async () => stored.get('server') ?? null,
    saveServer: async (value: string) => void stored.set('server', value),
    loadToken: async () => stored.get('token') ?? null,
    saveToken: async (value: string) => void stored.set('token', value),
    clearToken: async () => void stored.delete('token'),
    loadEmail: async () => stored.get('email') ?? null,
    saveEmail: async (value: string) => void stored.set('email', value),
    clearEmail: async () => void stored.delete('email'),
  },
}))

const pantry = (text: string) => json({ text, updated_at: '2026-11-23T15:00:00Z' })
const token = (value: string, status = 200) =>
  json({ token: value, expires_at: '2026-11-30T15:00:00Z' }, status)

const DEFAULT_SETTINGS = {
  household_size: 2,
  equipment: [],
  units: 'metric',
  updated_at: null,
}

const openRecipe = () =>
  localStorage.setItem('openchef.cook', JSON.stringify({ ...emptySession(), recipe: casserole() }))

beforeEach(() => {
  stored.clear()
  localStorage.clear()
  sessionStorage.clear()
})

async function openPantry(user = userEvent.setup()) {
  await user.click(await screen.findByRole('button', { name: 'Pantry' }))
  return user
}

describe('logging in', () => {
  const cookTab = () => screen.findByRole('button', { name: 'What can I cook tonight?' })
  const alert = () => screen.findByRole('alert')

  function emailServer(overrides: Parameters<typeof fakeServer>[0] = {}) {
    const sent: { codes: unknown[]; logins: unknown[] } = { codes: [], logins: [] }
    const fetch = fakeServer({
      'GET /api/session/method': () => json({ method: 'email' }),
      'POST /api/session/code': (init) => {
        sent.codes.push(JSON.parse(init.body as string))
        return json({}, 202)
      },
      'POST /api/session/email': (init) => {
        const body = JSON.parse(init.body as string)
        sent.logins.push(body)
        return body.code === '123456'
          ? json({ token: 't1', expires_at: 'x', email: 'ana@example.com' }, 201)
          : json({ errors: { detail: 'Unauthorized' } }, 401)
      },
      ...overrides,
    })
    return { fetch, sent }
  }

  async function askForCode(user: ReturnType<typeof userEvent.setup>, email = 'ana@example.com') {
    await user.type(await screen.findByLabelText('Email'), email)
    await user.click(screen.getByRole('button', { name: 'Email me a code' }))
  }

  describe('in a browser', () => {
    it('asks for the email first, then logs in at the sixth digit', async () => {
      const { sent } = emailServer()
      const user = userEvent.setup()
      render(<App requireServer={false} />)

      expect(await screen.findByLabelText('Email')).toBeInTheDocument()
      expect(screen.queryByLabelText('Server address')).toBeNull()
      await askForCode(user, ' ana@example.com ')
      const code = await screen.findByLabelText('6-digit code')
      expect(code).toHaveFocus()
      expect(code).toHaveAttribute('autocomplete', 'one-time-code')
      await user.type(code, '123456')

      expect(await cookTab()).toBeInTheDocument()
      expect(stored.get('token')).toBe('t1')
      expect(sent.codes).toEqual([{ email: 'ana@example.com' }])
      expect(sent.logins).toEqual([{ email: 'ana@example.com', code: '123456' }])
      expect(sessionStorage).toHaveLength(0)
    })

    it('takes a code pasted with a space', async () => {
      const { sent } = emailServer()
      const user = userEvent.setup()
      render(<App requireServer={false} />)
      await askForCode(user)

      await user.click(await screen.findByLabelText('6-digit code'))
      await user.paste('123 456')

      expect(await cookTab()).toBeInTheDocument()
      expect(sent.logins).toHaveLength(1)
    })

    it('asks for an email address before sending anything', async () => {
      const { sent } = emailServer()
      const user = userEvent.setup()
      render(<App requireServer={false} />)

      await askForCode(user, 'ana')

      expect(await alert()).toHaveTextContent('Enter your email address.')
      expect(sent.codes).toEqual([])
    })

    it('says when a code is wrong and sends a new one', async () => {
      const { sent } = emailServer()
      const user = userEvent.setup()
      render(<App requireServer={false} />)
      await askForCode(user)

      await user.type(await screen.findByLabelText('6-digit code'), '000000')
      expect(await alert()).toHaveTextContent("That code didn't work.")
      expect(sent.logins).toHaveLength(1)

      await user.click(screen.getByRole('button', { name: 'Send a new code' }))
      expect(await screen.findByRole('status')).toHaveTextContent('Only the newest code works.')
      expect(screen.queryByRole('alert')).toBeNull()
      expect(sent.codes).toHaveLength(2)

      await user.type(screen.getByLabelText('6-digit code'), '123456')
      expect(await cookTab()).toBeInTheDocument()
    })

    it('says when there were too many tries', async () => {
      emailServer({
        'POST /api/session/code': () => json({ errors: { detail: 'Too Many Requests' } }, 429),
      })
      const user = userEvent.setup()
      render(<App requireServer={false} />)

      await askForCode(user)

      expect(await alert()).toHaveTextContent('Too many tries.')
    })

    it('stays at the code step after a reload, until another email is used', async () => {
      const { fetch } = emailServer()
      const user = userEvent.setup()
      const { unmount } = render(<App requireServer={false} />)
      await askForCode(user)
      await screen.findByLabelText('6-digit code')
      unmount()
      fetch.mockClear()

      render(<App requireServer={false} />)
      expect(await screen.findByLabelText('6-digit code')).toBeInTheDocument()
      expect(screen.getByText('ana@example.com')).toBeInTheDocument()
      expect(fetch.mock.calls.map(([url]) => url)).not.toContain('/api/session/code')

      await user.click(screen.getByRole('button', { name: 'Use a different email' }))
      expect(screen.getByLabelText('Email')).toHaveValue('')
      expect(sessionStorage).toHaveLength(0)
    })

    it.each([
      ['a Tailscale server', { 'GET /api/session/method': () => json({ method: 'tailscale' }) }],
      ['an older server', {}],
    ])('logs in with Tailscale on %s', async (_name, routes) => {
      fakeServer({ ...routes, 'POST /api/session/tailscale': () => token('t1', 201) })
      const user = userEvent.setup()
      render(<App requireServer={false} />)

      await user.click(await screen.findByRole('button', { name: 'Log in' }))

      expect(await cookTab()).toBeInTheDocument()
      expect(stored.get('token')).toBe('t1')
    })

    it('shows an error for an unknown Tailscale login', async () => {
      fakeServer({ 'POST /api/session/tailscale': () => json({ errors: { detail: 'Unauthorized' } }, 401) })
      const user = userEvent.setup()
      render(<App requireServer={false} />)

      await user.click(await screen.findByRole('button', { name: 'Log in' }))

      expect(await alert()).toHaveTextContent("doesn't know your Tailscale login")
    })

    it('offers a retry when the server cannot be reached', async () => {
      let offline = true
      emailServer({
        'GET /api/session/method': () =>
          offline ? Promise.reject(new TypeError('Failed to fetch')) : json({ method: 'email' }),
      })
      const user = userEvent.setup()
      render(<App requireServer={false} />)

      expect(await alert()).toHaveTextContent("Can't reach this server.")
      offline = false
      await user.click(screen.getByRole('button', { name: 'Try again' }))

      expect(await screen.findByLabelText('Email')).toBeInTheDocument()
    })
  })

  describe('in the phone app', () => {
    const HOSTED = 'https://hosted.example.com'
    const phoneApp = (hostedServer = HOSTED) => <App requireServer hostedServer={hostedServer} />
    const nameField = () => screen.findByLabelText('Server address')
    const press = (user: ReturnType<typeof userEvent.setup>, name: string) =>
      user.click(screen.getByRole('button', { name }))

    async function openAddressStep() {
      const user = userEvent.setup()
      await user.click(await screen.findByRole('button', { name: 'Connect to my server' }))
      return user
    }

    async function connectTo(name: string) {
      const user = await openAddressStep()
      await user.type(await nameField(), name)
      await press(user, 'Connect')
      return user
    }

    async function connectToFull(address: string) {
      const user = await openAddressStep()
      await press(user, 'Not on Tailscale?')
      await user.type(await nameField(), address)
      await press(user, 'Connect')
      return user
    }

    async function logOut(user: ReturnType<typeof userEvent.setup>) {
      await user.click(await screen.findByRole('button', { name: 'Settings' }))
      await user.click(await screen.findByRole('button', { name: 'Log out' }))
    }

    it('offers email and your own server first, and contacts nobody', async () => {
      const { fetch } = emailServer()
      render(phoneApp())

      expect(await screen.findByLabelText('Email')).toBeInTheDocument()
      expect(screen.getByText('Invite-only for now.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Connect to my server' })).toBeInTheDocument()
      expect(screen.queryByLabelText('Server address')).toBeNull()
      expect(fetch).not.toHaveBeenCalled()
    })

    it('signs in to the hosted server and follows it to a new address', async () => {
      const { fetch } = emailServer({ 'POST /api/session/refresh': () => token('t2') })
      const user = userEvent.setup()
      const { unmount } = render(phoneApp())
      await askForCode(user)
      await user.type(await screen.findByLabelText('6-digit code'), '123456')
      await cookTab()
      expect(fetch).toHaveBeenCalledWith(`${HOSTED}/api/session/email`, expect.anything())
      unmount()
      fetch.mockClear()

      render(phoneApp('https://moved.example.com'))

      await cookTab()
      expect(fetch.mock.calls[0][0]).toBe('https://moved.example.com/api/session/refresh')
      expect(headersOf(fetch.mock.calls[0][1]!).authorization).toBe('Bearer t1')
      expect(stored.get('token')).toBe('t2')
    })

    it('goes back to both choices after logging out of the hosted server', async () => {
      emailServer({ 'GET /api/settings': () => json(DEFAULT_SETTINGS) })
      const user = userEvent.setup()
      render(phoneApp())
      await askForCode(user)
      await user.type(await screen.findByLabelText('6-digit code'), '123456')

      await logOut(user)

      expect(await screen.findByRole('button', { name: 'Connect to my server' })).toBeInTheDocument()
      expect(screen.getByLabelText('Email')).toHaveValue('')
    })

    it('logs in to a Tailscale server by name, and opens on it after logging out', async () => {
      const fetch = fakeServer({
        'GET /api/session/method': () => json({ method: 'tailscale' }),
        'POST /api/session/tailscale': () => token('t1', 201),
        'GET /api/settings': () => json(DEFAULT_SETTINGS),
      })
      render(phoneApp())

      const user = await connectTo('yak-bebop')

      await cookTab()
      expect(stored.get('server')).toBe('https://openchef.yak-bebop.ts.net')
      expect(fetch.mock.calls[1][0]).toBe('https://openchef.yak-bebop.ts.net/api/session/tailscale')

      await logOut(user)
      expect(await nameField()).toHaveValue('openchef.yak-bebop')
    })

    it('keeps only the name of a pasted address', async () => {
      const fetch = fakeServer({ 'POST /api/session/tailscale': () => token('t1', 201) })
      render(phoneApp())
      const user = await openAddressStep()

      await user.click(await nameField())
      await user.paste('https://kitchen.yak-bebop.ts.net')
      expect(await nameField()).toHaveValue('kitchen.yak-bebop')
      await press(user, 'Connect')

      await cookTab()
      expect(fetch.mock.calls[0][0]).toBe('https://kitchen.yak-bebop.ts.net/api/session/method')
    })

    it.each(['openchef.example.com', 'https://openchef.example.com'])(
      'signs in to a server off Tailscale entered as %s',
      async (address) => {
        const { fetch } = emailServer({ 'GET /api/settings': () => json(DEFAULT_SETTINGS) })
        render(phoneApp())

        const user = await connectToFull(address)
        await askForCode(user)
        await user.type(await screen.findByLabelText('6-digit code'), '123456')

        await cookTab()
        expect(stored.get('server')).toBe('https://openchef.example.com')
        expect(fetch).toHaveBeenCalledWith('https://openchef.example.com/api/session/email', expect.anything())

        await logOut(user)
        expect(await nameField()).toHaveValue('https://openchef.example.com')
      },
    )

    it('opens an install that already has an address on that address', async () => {
      stored.set('server', 'https://kitchen.example.ts.net')
      stored.set('token', 'old')
      const fetch = fakeServer({ 'POST /api/session/refresh': () => token('t2') })
      render(phoneApp())

      await cookTab()
      expect(fetch.mock.calls[0][0]).toBe('https://kitchen.example.ts.net/api/session/refresh')
    })

    it('says what to check when nothing answers', async () => {
      const offline = () => Promise.reject(new TypeError('Failed to fetch'))
      fakeServer({ 'GET /api/session/method': offline })
      render(phoneApp())

      const user = await connectTo('yak-bebop')
      expect(await alert()).toHaveTextContent('Check the name, and that Tailscale is on.')

      await press(user, 'Not on Tailscale?')
      expect(screen.queryByRole('alert')).toBeNull()
      await user.type(await nameField(), 'openchef.example.com')
      await press(user, 'Connect')
      expect(await alert()).toHaveTextContent(/Check the address\.$/)
    })

    it('says when the address is not an openChef server', async () => {
      fakeServer({})
      render(phoneApp())

      await connectTo('yak-bebop')

      expect(await alert()).toHaveTextContent("There's no openChef server at this address.")
    })

    it('asks for the tailnet before connecting', async () => {
      const fetch = fakeServer({})
      render(phoneApp())

      const user = await openAddressStep()
      await press(user, 'Connect')

      expect(await alert()).toHaveTextContent("then your tailnet's name.")
      expect(fetch).not.toHaveBeenCalled()
    })

    it('steps back with the back gesture', async () => {
      emailServer()
      render(phoneApp())
      const user = await connectToFull('openchef.example.com')
      await askForCode(user)
      await screen.findByLabelText('6-digit code')

      act(() => void goBack())
      expect(screen.getByLabelText('Email')).toHaveValue('')
      act(() => void goBack())
      expect(await nameField()).toHaveValue('https://openchef.example.com')
      act(() => void goBack())
      expect(screen.getByRole('button', { name: 'Connect to my server' })).toBeInTheDocument()
      expect(goBack()).toBe(false)
    })

    it('stays where it was left when a slow answer arrives', async () => {
      let answer = (_: Response) => {}
      fakeServer({ 'GET /api/session/method': () => new Promise<Response>((resolve) => (answer = resolve)) })
      render(phoneApp())
      const user = await connectTo('yak-bebop')

      await press(user, 'Back')
      await act(async () => answer(json({ method: 'email' })))

      expect(screen.getByRole('button', { name: 'Connect to my server' })).toBeInTheDocument()
    })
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

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument())
    expect(body).toEqual({ text: 'rice, oats' })
  })

  describe('updated from a note', () => {
    const before = 'Staples\nrice\n\nUse up\nspinach, lemon'
    const after = 'Staples\nrice\n\nUse up\nspinach, eggs'

    function serve(proposal: () => Response) {
      const sent: Record<string, unknown> = {}
      fakeServer({
        'POST /api/session/refresh': () => token('t2'),
        'GET /api/pantry': () => pantry(before),
        'POST /api/pantry/proposals': (init) => {
          sent.proposal = JSON.parse(init.body as string)
          return proposal()
        },
        'PUT /api/pantry': (init) => {
          sent.saved = JSON.parse(init.body as string)
          return pantry((sent.saved as { text: string }).text)
        },
      })
      return sent
    }

    async function propose(note: string) {
      render(<App requireServer={false} />)
      const user = await openPantry()
      await user.type(await screen.findByLabelText('What changed'), note)
      await user.click(screen.getByRole('button', { name: 'Propose changes' }))
      return user
    }

    it('shows the proposed changes and saves them once applied', async () => {
      const sent = serve(() => json({ text: after, reply: 'Added eggs and took out the lemon.' }))
      const user = await propose('bought eggs, used the lemon')

      expect(await screen.findByText('Added eggs and took out the lemon.')).toBeInTheDocument()
      expect(sent.proposal).toEqual({ text: before, note: 'bought eggs, used the lemon' })
      const changes = screen.getByRole('list', { name: 'Use up changes' })
      expect(changes).toHaveTextContent('+ eggs')
      expect(changes).toHaveTextContent('− lemon')
      expect(sent.saved).toBeUndefined()

      await user.click(screen.getByRole('button', { name: 'Apply' }))

      await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
      expect(sent.saved).toEqual({ text: after })
      expect(screen.getByLabelText('Pantry text')).toHaveValue(after)
      expect(screen.getByLabelText('What changed')).toHaveValue('')
      expect(screen.queryByRole('button', { name: 'Apply' })).not.toBeInTheDocument()
    })

    it('leaves the pantry alone when discarded', async () => {
      const sent = serve(() => json({ text: after, reply: 'Added eggs.' }))
      const user = await propose('bought eggs')

      await user.click(await screen.findByRole('button', { name: 'Discard' }))

      expect(screen.queryByText('Added eggs.')).not.toBeInTheDocument()
      expect(screen.getByLabelText('Pantry text')).toHaveValue(before)
      expect(screen.getByLabelText('What changed')).toHaveValue('bought eggs')
      expect(sent.saved).toBeUndefined()
    })

    it('says when there is nothing to change', async () => {
      serve(() => json({ text: before, reply: "That doesn't sound like food." }))
      await propose('hello')

      expect(await screen.findByText('Nothing to change.')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Apply' })).not.toBeInTheDocument()
    })

    it('drops a proposal once the pantry text is edited', async () => {
      serve(() => json({ text: after, reply: 'Added eggs.' }))
      const user = await propose('bought eggs')
      await screen.findByText('Added eggs.')

      await user.type(screen.getByLabelText('Pantry text'), ', kale')

      expect(screen.queryByText('Added eggs.')).not.toBeInTheDocument()
    })

    it('takes a dictated note and stops listening once sent', async () => {
      stubSpeech()
      const sent = serve(() => json({ text: after, reply: 'Added eggs.' }))
      render(<App requireServer={false} />)
      const user = await openPantry()

      await user.click(await screen.findByRole('button', { name: 'Dictate' }))
      recognition().hear('bought eggs')
      expect(screen.getByLabelText('What changed')).toHaveValue('bought eggs')
      await user.click(screen.getByRole('button', { name: 'Propose changes' }))
      recognition().hear('bought eggs and milk')

      expect(await screen.findByText('Added eggs.')).toBeInTheDocument()
      expect(sent.proposal).toEqual({ text: before, note: 'bought eggs' })
      expect(screen.getByLabelText('What changed')).toHaveValue('bought eggs')
      expect(screen.getByRole('button', { name: 'Dictate' })).toHaveAttribute('aria-pressed', 'false')
    })

    it('says why the note was not sent', async () => {
      serve(() => json({ errors: { detail: 'Bad Gateway', ai: 'refused' } }, 502))
      await propose('bought eggs')

      expect(await screen.findByRole('alert')).toHaveTextContent('Claude declined that.')
    })

    it('keeps the note when the daily limit is reached', async () => {
      serve(() => json({ errors: { detail: 'Too Many Requests', ai: 'daily_limit' } }, 429))
      await propose('bought eggs')

      expect(await screen.findByRole('alert')).toHaveTextContent("today's limit is reached")
      expect(screen.getByLabelText('What changed')).toHaveValue('bought eggs')
    })

    it('offers to apply a heading change on its own', async () => {
      const renamed = 'Staples\nrice\n\nUse up (by Sunday)\nspinach, lemon'
      const sent = serve(() => json({ text: renamed, reply: 'Moved the date to Sunday.' }))
      const user = await propose('use the spinach by Sunday')

      const changes = await screen.findByRole('list', { name: 'Headings changes' })
      expect(changes).toHaveTextContent('+ Use up (by Sunday)')
      expect(changes).toHaveTextContent('− Use up')
      await user.click(screen.getByRole('button', { name: 'Apply' }))

      await waitFor(() => expect(sent.saved).toEqual({ text: renamed }))
    })

    it('says when only order or spacing changes', async () => {
      serve(() => json({ text: 'Staples\nrice\n\nUse up\nlemon, spinach', reply: 'Put the lemon first.' }))
      await propose('lemon first')

      expect(await screen.findByText('Only changes order, spacing or capitalization.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Apply' })).toBeEnabled()
    })

    it('waits for a running save before applying', async () => {
      const edited = `${before}, kale`
      let finishSave = () => {}
      fakeServer({
        'POST /api/session/refresh': () => token('t2'),
        'GET /api/pantry': () => pantry(before),
        'POST /api/pantry/proposals': () => json({ text: `${edited}, eggs`, reply: 'Added eggs.' }),
        'PUT /api/pantry': (init) =>
          new Promise((resolve) => {
            finishSave = () => resolve(pantry(JSON.parse(init.body as string).text))
          }),
      })
      render(<App requireServer={false} />)
      const user = await openPantry()
      await user.type(await screen.findByLabelText('Pantry text'), ', kale')
      await user.type(screen.getByLabelText('What changed'), 'bought eggs')
      await user.click(screen.getByRole('button', { name: 'Propose changes' }))
      await screen.findByText('Added eggs.')

      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled()
      act(() => finishSave())
      await waitFor(() => expect(screen.getByRole('button', { name: 'Apply' })).toBeEnabled())
    })
  })

  it('goes back to Cook with the back gesture', async () => {
    fakeServer({
      'POST /api/session/refresh': () => token('t2'),
      'GET /api/pantry': () => pantry('rice'),
    })
    render(<App requireServer={false} />)
    await openPantry()
    await screen.findByLabelText('Pantry text')

    act(() => void goBack())

    expect(screen.getByRole('button', { name: 'Cook' })).toHaveAttribute('aria-current', 'page')
    expect(goBack()).toBe(false)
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

it("shows the recipe in the household's units", async () => {
  stored.set('token', 'old')
  openRecipe()
  fakeServer({
    'POST /api/session/refresh': () => token('t2'),
    'GET /api/settings': () => json({ ...DEFAULT_SETTINGS, units: 'us' }),
  })
  render(<App requireServer={false} />)

  expect(await screen.findByText('½ cup')).toBeInTheDocument()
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

  it('switches the open recipe to the units chosen', async () => {
    openRecipe()
    const bodies = settingsServer(saved)
    const user = await openSettings()

    await user.click(screen.getByRole('button', { name: 'US' }))
    await user.click(screen.getByRole('button', { name: 'Cook' }))

    expect(await screen.findByText('½ cup')).toBeInTheDocument()
    expect(screen.queryByText('100 g')).toBeNull()
    expect(bodies).toEqual([{ units: 'us' }])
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

  it('shows the address on a server with email sign-in, until logging out', async () => {
    stored.clear()
    fakeServer({
      'GET /api/session/method': () => json({ method: 'email' }),
      'POST /api/session/code': () => json({}, 202),
      'POST /api/session/email': () =>
        json({ token: 't1', expires_at: 'x', email: 'ana@example.com' }, 201),
      'POST /api/session/refresh': () => token('t2'),
      'GET /api/settings': () => json(DEFAULT_SETTINGS),
      'DELETE /api/session': () => new Response(null, { status: 204 }),
    })
    const user = userEvent.setup()
    const { unmount } = render(<App requireServer={false} />)
    await user.type(await screen.findByLabelText('Email'), 'Ana@example.com{Enter}')
    await user.type(await screen.findByLabelText('6-digit code'), '123456')
    await user.click(await screen.findByRole('button', { name: 'Settings' }))
    expect(await screen.findByText('ana@example.com')).toBeInTheDocument()
    expect(screen.queryByText('Logged in with Tailscale')).toBeNull()
    unmount()

    await openSettings()
    expect(screen.getByText('ana@example.com')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Log out' }))
    expect(await screen.findByLabelText('Email')).toHaveValue('')
    expect(stored.has('email')).toBe(false)
  })

  it('says Tailscale on a Tailscale server, even though it answers with an email', async () => {
    stored.clear()
    fakeServer({
      'GET /api/session/method': () => json({ method: 'tailscale' }),
      'POST /api/session/tailscale': () =>
        json({ token: 't1', expires_at: 'x', email: 'ana@example.com' }, 201),
      'GET /api/settings': () => json(DEFAULT_SETTINGS),
    })
    const user = userEvent.setup()
    render(<App requireServer={false} />)
    await user.click(await screen.findByRole('button', { name: 'Log in' }))
    await user.click(await screen.findByRole('button', { name: 'Settings' }))

    expect(await screen.findByText('Logged in with Tailscale')).toBeInTheDocument()
    expect(screen.queryByText('ana@example.com')).toBeNull()
  })

  it('opens About & updates and goes back', async () => {
    settingsServer(saved)
    const user = await openSettings()

    await user.click(screen.getByRole('button', { name: /About & updates/ }))
    expect(screen.getByRole('link', { name: /Get the Android app/ })).toHaveAttribute(
      'href',
      'https://github.com/bautrey37/openChef/releases/latest',
    )
    act(() => void goBack())
    expect(screen.getByRole('heading', { name: 'Household' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /About & updates/ }))
    await user.click(screen.getByRole('button', { name: 'Back to Settings' }))
    expect(screen.getByRole('heading', { name: 'Household' })).toBeInTheDocument()
  })

  it('goes back to Cook from another tab while About & updates is open', async () => {
    settingsServer(saved)
    const user = await openSettings()

    await user.click(screen.getByRole('button', { name: /About & updates/ }))
    await openPantry(user)
    act(() => void goBack())

    expect(screen.getByRole('button', { name: 'Cook' })).toHaveAttribute('aria-current', 'page')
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
