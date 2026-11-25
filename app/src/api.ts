export type Connection = { server: string; token: string }
export type TokenResponse = { token: string; expires_at: string }
export type Pantry = { text: string; updated_at: string | null }
export type Equipment = 'oven' | 'stovetop' | 'microwave' | 'blender' | 'slow_cooker' | 'air_fryer'
export type Settings = {
  household_size: number
  equipment: Equipment[]
  updated_at: string | null
}
export type SettingsChanges = Partial<Omit<Settings, 'updated_at'>>
export type FieldErrors = Record<string, string[]>

export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: FieldErrors

  constructor(status: number, fieldErrors: FieldErrors = {}) {
    super(`Request failed with status ${status}`)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

type RequestOptions = { method?: string; token?: string; body?: unknown }

async function request<T>(server: string, path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' }
  if (options.body !== undefined) headers['content-type'] = 'application/json'
  if (options.token) headers.authorization = `Bearer ${options.token}`

  const response = await fetch(`${server.replace(/\/+$/, '')}/api${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })

  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    const errors = payload?.errors
    const fieldErrors = errors && typeof errors === 'object' && !('detail' in errors) ? errors : {}
    throw new ApiError(response.status, fieldErrors)
  }

  return (response.status === 204 ? undefined : await response.json()) as T
}

export const login = (server: string) =>
  request<TokenResponse>(server, '/session/tailscale', { method: 'POST' })

export const refresh = ({ server, token }: Connection) =>
  request<TokenResponse>(server, '/session/refresh', { method: 'POST', token })

export const logout = ({ server, token }: Connection) =>
  request<void>(server, '/session', { method: 'DELETE', token })

export const getPantry = ({ server, token }: Connection) =>
  request<Pantry>(server, '/pantry', { token })

export const savePantry = ({ server, token }: Connection, text: string) =>
  request<Pantry>(server, '/pantry', { method: 'PUT', token, body: { text } })

export const getSettings = ({ server, token }: Connection) =>
  request<Settings>(server, '/settings', { token })

export const saveSettings = ({ server, token }: Connection, changes: SettingsChanges) =>
  request<Settings>(server, '/settings', { method: 'PUT', token, body: changes })

export const isUnauthorized = (error: unknown) =>
  error instanceof ApiError && error.status === 401
