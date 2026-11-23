import { vi } from 'vitest'

type Handler = (init: RequestInit) => Response | Promise<Response>

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

export function fakeServer(routes: Record<string, Handler>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const { pathname } = new URL(String(input), 'http://app.test')
    const handler = routes[`${init.method ?? 'GET'} ${pathname}`]
    return handler ? handler(init) : json({ errors: { detail: 'Not Found' } }, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

export const headersOf = (init: RequestInit) => init.headers as Record<string, string>
