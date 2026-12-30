import { describe, expect, it } from 'vitest'
import {
  ApiError,
  NoServerError,
  login,
  loginWithCode,
  requestCode,
  savePantry,
  signInMethod,
} from './api'
import { fakeServer, json } from './test/fakeServer'

describe('api', () => {
  it('joins the server address and path, ignoring a trailing slash', async () => {
    const fetch = fakeServer({
      'POST /api/session/tailscale': () => json({ token: 't', expires_at: 'x' }, 201),
    })

    await login('https://kitchen.example.ts.net/')

    expect(fetch.mock.calls[0][0]).toBe('https://kitchen.example.ts.net/api/session/tailscale')
  })

  it('sends the token as a bearer header', async () => {
    const fetch = fakeServer({ 'PUT /api/pantry': () => json({ text: 'rice', updated_at: null }) })

    await savePantry({ server: '', token: 'abc' }, 'rice')

    const init = fetch.mock.calls[0][1] as RequestInit
    expect(init.headers).toMatchObject({ authorization: 'Bearer abc' })
    expect(JSON.parse(init.body as string)).toEqual({ text: 'rice' })
  })

  it('exposes field errors from a 422 and none from a 401', async () => {
    fakeServer({ 'PUT /api/pantry': () => json({ errors: { text: ['is too long'] } }, 422) })
    const tooLong = await savePantry({ server: '', token: 'abc' }, 'x').catch((e) => e)
    expect(tooLong).toBeInstanceOf(ApiError)
    expect(tooLong).toMatchObject({ status: 422, fieldErrors: { text: ['is too long'] } })

    fakeServer({
      'POST /api/session/tailscale': () => json({ errors: { detail: 'Unauthorized' } }, 401),
    })
    const denied = await login('').catch((e) => e)
    expect(denied).toMatchObject({ status: 401, fieldErrors: {} })
  })

  describe('the sign-in method', () => {
    it('is the one the server names', async () => {
      fakeServer({ 'GET /api/session/method': () => json({ method: 'email' }) })
      expect(await signInMethod('')).toBe('email')
    })

    it('is Tailscale on a server too old to say', async () => {
      fakeServer({})
      expect(await signInMethod('')).toBe('tailscale')
    })

    it.each([
      ['a web page', () => new Response('<!doctype html>')],
      ['other JSON', () => json({ hello: 'world' })],
      ['null', () => json(null)],
    ])('is refused when the answer is %s', async (_name, answer) => {
      fakeServer({ 'GET /api/session/method': answer })
      await expect(signInMethod('')).rejects.toBeInstanceOf(NoServerError)
    })

    it('passes on a server error and a failed connection', async () => {
      fakeServer({ 'GET /api/session/method': () => json({ errors: { detail: 'x' } }, 500) })
      await expect(signInMethod('')).rejects.toMatchObject({ status: 500 })

      fakeServer({ 'GET /api/session/method': () => Promise.reject(new TypeError('Failed to fetch')) })
      await expect(signInMethod('')).rejects.toBeInstanceOf(TypeError)
    })
  })

  it.each([404, 405])('says there is no server when the Tailscale route answers %i', async (status) => {
    fakeServer({ 'POST /api/session/tailscale': () => new Response('no', { status }) })
    await expect(login('')).rejects.toBeInstanceOf(NoServerError)
  })

  it('asks for a code and signs in with it', async () => {
    const sent: unknown[] = []
    fakeServer({
      'POST /api/session/code': (init) => {
        sent.push(JSON.parse(init.body as string))
        return json({}, 202)
      },
      'POST /api/session/email': (init) => {
        sent.push(JSON.parse(init.body as string))
        return json({ token: 't', expires_at: 'x', email: 'ana@example.com' }, 201)
      },
    })

    await requestCode('', 'ana@example.com')
    const answer = await loginWithCode('', 'ana@example.com', '012345')

    expect(answer).toMatchObject({ token: 't', email: 'ana@example.com' })
    expect(sent).toEqual([{ email: 'ana@example.com' }, { email: 'ana@example.com', code: '012345' }])
  })
})
