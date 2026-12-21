import type { Pantry, PantryProposal, Settings, Turn } from '../api'
import { emptySession, type Message, type Session, saveSession } from '../cook/session'
import { storage } from '../storage'
import { ideas, proposedPantryText, pantryText, recipe } from './data'

const SUGGESTIONS = ['Add an egg on top', 'Make it spicier', 'No onion']

const asked: Message[] = [
  { id: 'm1', role: 'user', text: 'What can I cook tonight?' },
  {
    id: 'm2',
    role: 'assistant',
    text: 'Three ideas that use up your spinach, lemon and chicken.',
    ideas,
    outcome: { kind: 'none' },
  },
]

const opened: Message[] = [
  ...asked,
  { id: 'm3', role: 'user', text: `Let's make this one: ${recipe.title}` },
  {
    id: 'm4',
    role: 'assistant',
    text: 'Here it is, for 2.',
    ideas: [],
    outcome: { kind: 'opened', undoable: false, undone: false },
  },
]

function session(state: string): Session {
  const withRecipe = { ...emptySession(), messages: opened, recipe, suggestions: SUGGESTIONS }
  switch (state) {
    case 'start':
      return emptySession()
    case 'ideas':
      return { ...emptySession(), messages: asked, suggestions: ['Something quicker', 'No chicken'] }
    case 'cook':
      return {
        ...withRecipe,
        cooking: true,
        step: 2,
        timers: { s3: { endsAt: Date.now() + 12 * 60_000, minutes: 15 } },
      }
    default:
      return withRecipe
  }
}

let pantry: Pantry = { text: pantryText, updated_at: '2026-12-18T19:02:00Z' }
let settings: Settings = {
  household_size: 2,
  equipment: ['oven', 'stovetop', 'microwave'],
  units: 'metric',
  updated_at: null,
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

async function fakeServer(route: string, body: Record<string, unknown>): Promise<Response> {
  const now = new Date().toISOString()
  switch (route) {
    case 'POST /session/refresh':
      return json({ token: 'demo', expires_at: '2099-01-01T00:00:00Z' })
    case 'GET /pantry':
      return json(pantry)
    case 'PUT /pantry':
      pantry = { text: String(body.text), updated_at: now }
      return json(pantry)
    case 'POST /pantry/proposals':
      return json({
        text: proposedPantryText,
        reply: 'Added rice vinegar and mushrooms, and took out the lemon.',
      } satisfies PantryProposal)
    case 'GET /settings':
      return json(settings)
    case 'PUT /settings':
      settings = { ...settings, ...body, updated_at: now }
      return json(settings)
    case 'POST /cook/turns':
      return json({
        reply: 'This is the demo, so nothing went to Claude.',
        ideas: [],
        recipe: null,
        tags: [],
        suggestions: SUGGESTIONS,
      } satisfies Turn)
    default:
      return json({ errors: { detail: 'Not Found' } }, 404)
  }
}

const realFetch = window.fetch.bind(window)
window.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href)
  if (!url.pathname.startsWith('/api/')) return realFetch(input, init)
  const body = typeof init?.body === 'string' ? JSON.parse(init.body) : {}
  return fakeServer(`${init?.method ?? 'GET'} ${url.pathname.slice(4)}`, body)
}

saveSession(session(new URLSearchParams(location.search).get('state') ?? 'recipe'))
await storage.saveToken('demo')
await import('../main')
