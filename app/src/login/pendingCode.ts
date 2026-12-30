export type PendingCode = { server: string; email: string }

const KEY = 'openchef.pendingCode'

export function loadPendingCode(): PendingCode | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
    if (typeof saved?.server === 'string' && typeof saved?.email === 'string') return saved
  } catch {
    // A broken or blocked store starts at the first step.
  }
  return null
}

export function savePendingCode(pending: PendingCode | null) {
  try {
    if (pending) sessionStorage.setItem(KEY, JSON.stringify(pending))
    else sessionStorage.removeItem(KEY)
  } catch {
    // Storage blocked: a reload goes back to the first step.
  }
}
