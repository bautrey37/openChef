export const NAME_START = 'openchef.'

const LABEL = '[a-z0-9-]+'
const NAME = new RegExp(`^${LABEL}\\.${LABEL}$`)
const TAILSCALE_ADDRESS = new RegExp(`^https://(${LABEL}\\.${LABEL})\\.ts\\.net/*$`)
// Not anchored at the start: a paste usually lands behind the "openchef." already there.
const PASTED = new RegExp(`(${LABEL}\\.${LABEL})\\.ts\\.net(?:/.*)?$`)

export const isTailscale = (server: string) => {
  try {
    return new URL(server).hostname.endsWith('.ts.net')
  } catch {
    return false
  }
}

export const tailscaleName = (server: string) =>
  TAILSCALE_ADDRESS.exec(server.trim().toLowerCase())?.[1] ?? null

export function readName(typed: string) {
  const value = typed.trim().toLowerCase()
  return PASTED.exec(value)?.[1] ?? value
}

export const fromName = (name: string) => (NAME.test(name) ? `https://${name}.ts.net` : null)

export function fromFullAddress(typed: string) {
  const value = typed.trim()
  if (!value) return null
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return `${url.origin}${url.pathname}`.replace(/\/+$/, '')
  } catch {
    return null
  }
}
