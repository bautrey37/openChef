export type Connection = { server: string; token: string }
export type SignInMethod = 'email' | 'tailscale'
export type TokenResponse = { token: string; expires_at: string; email?: string }
export type Pantry = { text: string; updated_at: string | null }
export type PantryProposal = { text: string; reply: string }
export type Equipment = 'oven' | 'stovetop' | 'microwave' | 'blender' | 'slow_cooker' | 'air_fryer'
export type Units = 'metric' | 'us'
export type Settings = {
  household_size: number
  equipment: Equipment[]
  units: Units
  updated_at: string | null
}
export type SettingsChanges = Partial<Omit<Settings, 'updated_at'>>
export type FieldErrors = Record<string, string[]>

export type Amount = { quantity: number | null; unit: string }
export type Ingredient = { key: string; name: string; metric: Amount; us: Amount }
export type IngredientGroup = { key: string; name: string; items: Ingredient[] }
export type Step = {
  key: string
  title: string
  text: string
  uses: string[]
  timer_minutes: number | null
}
export type Note = { key: string; label: string; text: string }
export type Recipe = {
  title: string
  description: string
  servings: number
  total_minutes: number
  uses_up: string[]
  groups: IngredientGroup[]
  steps: Step[]
  notes: Note[]
}
export type Idea = { title: string; summary: string; minutes: number }
export type Turn = {
  reply: string
  ideas: Idea[]
  recipe: Recipe | null
  tags: { key: string; text: string }[]
  suggestions: string[]
}
export type TurnRequest = {
  message: string
  history: { role: 'user' | 'assistant'; text: string }[]
  recipe: Recipe | null
}
export type AiProblem =
  | 'not_configured'
  | 'unavailable'
  | 'refused'
  | 'incomplete'
  | 'invalid_output'
  | 'daily_limit'

export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: FieldErrors
  readonly aiProblem: AiProblem | null

  constructor(status: number, fieldErrors: FieldErrors = {}, aiProblem: AiProblem | null = null) {
    super(`Request failed with status ${status}`)
    this.status = status
    this.fieldErrors = fieldErrors
    this.aiProblem = aiProblem
  }
}

export class NoServerError extends Error {
  constructor() {
    super('No openChef server at this address')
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
    throw new ApiError(response.status, fieldErrors, errors?.ai ?? null)
  }

  return (response.status === 204 ? undefined : await response.json()) as T
}

const isStatus = (error: unknown, ...statuses: number[]) =>
  error instanceof ApiError && statuses.includes(error.status)

export async function signInMethod(server: string): Promise<SignInMethod> {
  try {
    const answer = await request<{ method?: unknown } | null>(server, '/session/method')
    if (answer?.method === 'email' || answer?.method === 'tailscale') return answer.method
  } catch (error) {
    // Servers older than email sign-in don't have this route.
    if (isStatus(error, 404)) return 'tailscale'
    if (!(error instanceof SyntaxError)) throw error
  }
  throw new NoServerError()
}

export async function login(server: string) {
  try {
    return await request<TokenResponse>(server, '/session/tailscale', { method: 'POST' })
  } catch (error) {
    throw isStatus(error, 404, 405) ? new NoServerError() : error
  }
}

export const requestCode = (server: string, email: string) =>
  request<object>(server, '/session/code', { method: 'POST', body: { email } })

export const loginWithCode = (server: string, email: string, code: string) =>
  request<TokenResponse>(server, '/session/email', { method: 'POST', body: { email, code } })

export const refresh = ({ server, token }: Connection) =>
  request<TokenResponse>(server, '/session/refresh', { method: 'POST', token })

export const logout = ({ server, token }: Connection) =>
  request<void>(server, '/session', { method: 'DELETE', token })

export const getPantry = ({ server, token }: Connection) =>
  request<Pantry>(server, '/pantry', { token })

export const savePantry = ({ server, token }: Connection, text: string) =>
  request<Pantry>(server, '/pantry', { method: 'PUT', token, body: { text } })

export const proposePantry = ({ server, token }: Connection, text: string, note: string) =>
  request<PantryProposal>(server, '/pantry/proposals', { method: 'POST', token, body: { text, note } })

export const getSettings = ({ server, token }: Connection) =>
  request<Settings>(server, '/settings', { token })

export const saveSettings = ({ server, token }: Connection, changes: SettingsChanges) =>
  request<Settings>(server, '/settings', { method: 'PUT', token, body: changes })

export const takeTurn = ({ server, token }: Connection, turn: TurnRequest) =>
  request<Turn>(server, '/cook/turns', { method: 'POST', token, body: turn })

export const isUnauthorized = (error: unknown) => isStatus(error, 401)
