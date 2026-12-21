import type { Idea, Recipe, Turn, TurnRequest, Units } from '../api'
import { countChanges, display } from './recipe'

export type Outcome =
  | { kind: 'none' }
  | { kind: 'unchanged' }
  | { kind: 'opened'; undoable: boolean; undone: boolean }
  | { kind: 'updated'; count: number; undone: boolean }

export type Message =
  | { id: string; role: 'user'; text: string; failed?: string }
  | { id: string; role: 'assistant'; text: string; ideas: Idea[]; outcome: Outcome }

export type Timer = { endsAt: number; minutes: number }

export type Session = {
  messages: Message[]
  recipe: Recipe | null
  before: Recipe | null
  tags: Record<string, string>
  undo: { recipe: Recipe; servings: number | null }[]
  servings: number | null
  units: Units
  suggestions: string[]
  cooking: boolean
  step: number
  timers: Record<string, Timer>
}

const KEY = 'openchef.cook'
const MAX_UNDO = 20
const MAX_HISTORY = 40

export const emptySession = (units: Units = 'metric'): Session => ({
  messages: [],
  recipe: null,
  before: null,
  tags: {},
  undo: [],
  servings: null,
  units,
  suggestions: [],
  cooking: false,
  step: 0,
  timers: {},
})

export function loadSession(): Session {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (saved && Array.isArray(saved.messages)) return { ...emptySession(), ...saved }
  } catch {
    // A broken saved session starts a new one.
  }
  return emptySession()
}

export function saveSession(session: Session) {
  try {
    localStorage.setItem(KEY, JSON.stringify(session))
  } catch {
    // Storage full or blocked: the session lasts until the page closes.
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing saved to clear.
  }
}

let counter = 0
export const newId = () => `${Date.now().toString(36)}-${(counter++).toString(36)}`

export const shownServings = (session: Session) =>
  session.servings ?? session.recipe?.servings ?? 1

function assistantText(message: Extract<Message, { role: 'assistant' }>) {
  let text = message.text
  if (message.ideas.length) text += `\nIdeas: ${message.ideas.map((idea) => idea.title).join('; ')}`
  if ('undone' in message.outcome && message.outcome.undone) text += '\n(The cook undid this change.)'
  return text
}

export function turnRequest(session: Session, message: string): TurnRequest {
  const history = session.messages
    .filter((m) => m.role === 'assistant' || !m.failed)
    .slice(-MAX_HISTORY)
    .map((m) =>
      m.role === 'user'
        ? { role: 'user' as const, text: m.text }
        : { role: 'assistant' as const, text: assistantText(m) },
    )
  return { message, history, recipe: session.recipe }
}

function sharesKeys(a: Recipe, b: Recipe) {
  const keys = (r: Recipe) => [...r.groups.flatMap((g) => g.items), ...r.steps].map((x) => x.key)
  const before = new Set(keys(a))
  return keys(b).some((key) => before.has(key))
}

export function applyTurn(session: Session, turn: Turn): Session {
  const prev = session.recipe
  const next = turn.recipe
  const base = { ...session, suggestions: turn.suggestions }
  const reply = (outcome: Outcome): Message => ({
    id: newId(),
    role: 'assistant',
    text: turn.reply,
    ideas: turn.ideas,
    outcome,
  })

  const servings = next && prev && next.servings === prev.servings ? session.servings : null
  const shown = servings ?? next?.servings ?? 1
  const count =
    next && prev
      ? countChanges(display(next, shown, session.units), display(prev, shown, session.units)) +
        (next.servings === prev.servings ? 0 : 1)
      : 0

  if (!next || (prev && count === 0)) {
    return {
      ...base,
      before: null,
      tags: {},
      messages: [...session.messages, reply({ kind: prev ? 'unchanged' : 'none' })],
    }
  }

  const fresh = !prev || !sharesKeys(prev, next)
  return {
    ...base,
    recipe: next,
    before: fresh ? null : prev,
    tags: fresh ? {} : Object.fromEntries(turn.tags.map((tag) => [tag.key, tag.text])),
    undo: prev ? [...session.undo, { recipe: prev, servings: session.servings }].slice(-MAX_UNDO) : session.undo,
    servings,
    cooking: fresh ? false : session.cooking,
    step: fresh ? 0 : session.step,
    timers: fresh ? {} : session.timers,
    messages: [
      ...session.messages,
      reply(
        fresh
          ? { kind: 'opened', undoable: Boolean(prev), undone: false }
          : { kind: 'updated', count, undone: false },
      ),
    ],
  }
}

export const keepChange = (session: Session): Session => ({ ...session, before: null, tags: {} })

export function undoChange(session: Session): Session {
  const last = session.undo[session.undo.length - 1]
  if (!last) return session
  const messages = [...session.messages]
  const index = messages.findLastIndex(
    (m) =>
      m.role === 'assistant' &&
      ((m.outcome.kind === 'updated' && !m.outcome.undone) ||
        (m.outcome.kind === 'opened' && m.outcome.undoable && !m.outcome.undone)),
  )
  const target = messages[index]
  if (target?.role === 'assistant' && 'undone' in target.outcome) {
    messages[index] = { ...target, outcome: { ...target.outcome, undone: true } }
  }
  return {
    ...session,
    recipe: last.recipe,
    servings: last.servings,
    before: null,
    tags: {},
    undo: session.undo.slice(0, -1),
    messages,
  }
}
