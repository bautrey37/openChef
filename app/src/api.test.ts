import { describe, expect, it } from 'vitest'
import { ApiError, login, savePantry } from './api'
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
})
