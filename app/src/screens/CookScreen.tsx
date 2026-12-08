import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError, type Connection, type Idea, getPantry, isUnauthorized, takeTurn } from '../api'
import { Dock, Messages, type Toast } from '../cook/Chat'
import { CookMode } from '../cook/CookMode'
import { display, type Units } from '../cook/recipe'
import { RecipeCard } from '../cook/RecipeCard'
import { pantryParts } from '../pantry/text'
import {
  type Session,
  applyTurn,
  emptySession,
  loadSession,
  newId,
  saveSession,
  shownServings,
  turnRequest,
  undoChange,
} from '../cook/session'

type Props = {
  connection: Connection
  active: boolean
  onUnauthorized: () => void
}

const STARTERS = ['What can I cook tonight?', 'Something quick', 'Use up what needs using']

function turnErrorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return "Not sent. Can't reach the server."
  switch (error.aiProblem) {
    case 'not_configured':
      return "Recipes aren't set up yet: the server needs an Anthropic API key."
    case 'refused':
      return 'Claude declined that request. Try asking another way.'
    case 'unavailable':
      return "Couldn't reach Claude. Try again in a moment."
    case 'incomplete':
    case 'invalid_output':
      return "Claude's answer came back incomplete. Try again."
    default:
      return error.status === 422
        ? 'Not sent: messages can be up to 2,000 characters.'
        : `The server had a problem (${error.status}). Try again.`
  }
}

export function CookScreen({ connection, active, onUnauthorized }: Props) {
  const [session, setSession] = useState<Session>(loadSession)
  const [view, setView] = useState<'recipe' | 'chat'>('recipe')
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [toast, setToast] = useState<Toast | null>(null)
  const [recipeDot, setRecipeDot] = useState(false)
  const [useUp, setUseUp] = useState<string[]>([])
  const [clock, setClock] = useState(() => Date.now())
  const latest = useRef(session)
  const discarded = useRef<Session | null>(null)
  const viewRef = useRef(view)
  useEffect(() => {
    viewRef.current = view
  }, [view])

  const update = useCallback((change: (current: Session) => Session) => {
    latest.current = change(latest.current)
    setSession(latest.current)
  }, [])

  useEffect(() => saveSession(session), [session])

  useEffect(() => {
    if (!active) return
    let current = true
    getPantry(connection).then(
      (pantry) => current && setUseUp(pantryParts(pantry.text).useUp.slice(0, 4)),
      () => undefined,
    )
    return () => {
      current = false
    }
  }, [active, connection])

  const timerCount = Object.keys(session.timers).length
  useEffect(() => {
    if (timerCount === 0) return
    const interval = setInterval(() => setClock(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [timerCount])

  const rang = useRef(new Set<number>())
  useEffect(() => {
    for (const timer of Object.values(session.timers)) {
      if (timer.endsAt <= clock && !rang.current.has(timer.endsAt)) {
        rang.current.add(timer.endsAt)
        navigator.vibrate?.([300, 150, 300])
      }
    }
  }, [clock, session.timers])

  async function send(raw: string) {
    const message = raw.trim()
    if (!message || pending) return
    const request = turnRequest(latest.current, message)
    const id = newId()
    update((s) => ({
      ...s,
      messages: [
        ...s.messages.filter((m) => m.role === 'assistant' || !m.failed),
        { id, role: 'user', text: message },
      ],
    }))
    setDraft('')
    setToast(null)
    setPending(true)

    try {
      const turn = await takeTurn(connection, request)
      const hadRecipe = latest.current.recipe !== null
      update((s) => applyTurn(s, turn))
      const outcome = latest.current.messages.at(-1)
      const changed =
        outcome?.role === 'assistant' &&
        (outcome.outcome.kind === 'opened' || outcome.outcome.kind === 'updated')

      if (changed && !hadRecipe) setView('recipe')
      if (changed && hadRecipe && viewRef.current === 'chat') setRecipeDot(true)
      if (changed && (viewRef.current === 'recipe' || !hadRecipe)) {
        setToast({ text: turn.reply, action: hadRecipe ? 'undo' : null })
      }
    } catch (error) {
      if (isUnauthorized(error)) return onUnauthorized()
      update((s) => ({
        ...s,
        messages: s.messages.map((m) =>
          m.id === id && m.role === 'user' ? { ...m, failed: turnErrorMessage(error) } : m,
        ),
      }))
    } finally {
      setPending(false)
    }
  }

  function undo() {
    update(undoChange)
    setToast({ text: 'Undone. The recipe is back to how it was.', action: null })
  }

  function startOver() {
    discarded.current = latest.current
    update((s) => emptySession(s.units))
    setToast({ text: 'Started over.', action: 'restore' })
    setView('recipe')
    setRecipeDot(false)
  }

  function handleToastAction() {
    if (toast?.action === 'undo') return undo()
    if (toast?.action === 'restore' && discarded.current) {
      const restored = discarded.current
      discarded.current = null
      update(() => restored)
      setToast(null)
    }
  }

  function setTimer(key: string, minutes: number | null) {
    update((s) => {
      const timers = { ...s.timers }
      if (minutes === null) delete timers[key]
      else timers[key] = { endsAt: Date.now() + minutes * 60_000, minutes }
      return { ...s, timers }
    })
    setClock(Date.now())
  }

  const pick = (idea: Idea) => send(`Let's make this one: ${idea.title}`)
  const retry = (text: string) => send(text)
  const showRecipe = () => {
    setView('recipe')
    setRecipeDot(false)
  }

  const { recipe, before, units } = session
  const servings = shownServings(session)
  const now = useMemo(() => recipe && display(recipe, servings, units), [recipe, servings, units])
  const beforeDisplay = useMemo(
    () => before && display(before, servings, units),
    [before, servings, units],
  )

  const chips = session.messages.length === 0 ? STARTERS : session.suggestions
  const dock = (
    <Dock
      draft={draft}
      placeholder={recipe ? 'Change anything, or ask' : 'Ask for anything'}
      chips={chips}
      pending={pending}
      toast={toast}
      onDraft={setDraft}
      onSend={send}
      onToastAction={handleToastAction}
      onDismissToast={() => setToast(null)}
    />
  )
  const messages = (
    <Messages
      messages={session.messages}
      pending={pending}
      shown={!session.recipe || view === 'chat'}
      onPick={pick}
      onOpenRecipe={showRecipe}
      onRetry={retry}
    />
  )

  if (!recipe || !now) {
    return (
      <main className="cook">
        <header className="cook__intro">
          <h1>What can I cook?</h1>
          {session.messages.length === 0 && (
            <p className="muted">Ask for ideas or name a dish. Recipes start from your pantry.</p>
          )}
          {useUp.length > 0 && (
            <p className="cook__useup">
              Use up first
              {useUp.map((item) => (
                <span key={item} className="pill pill--useup">
                  {item}
                </span>
              ))}
            </p>
          )}
        </header>
        <div className="cook__scroll">{messages}</div>
        {dock}
      </main>
    )
  }

  if (session.cooking && now.steps.length > 0) {
    return (
      <CookMode
        now={now}
        servings={servings}
        unitsLabel={units === 'metric' ? 'metric' : 'US'}
        step={session.step}
        timers={session.timers}
        clock={clock}
        onStep={(step) => update((s) => ({ ...s, step }))}
        onTimer={setTimer}
        onBack={() => update((s) => ({ ...s, cooking: false }))}
        onDone={() => {
          update((s) => ({ ...s, cooking: false, step: 0, timers: {} }))
          setToast({ text: 'Enjoy the meal.', action: null })
        }}
      />
    )
  }

  const setUnits = (next: Units) => update((s) => ({ ...s, units: next }))
  return (
    <main className="cook cook--workspace" data-view={view}>
      <header className="cook__bar">
        <div role="group" aria-label="Window" className="switch">
          <button type="button" aria-pressed={view === 'recipe'} onClick={showRecipe}>
            Recipe
            {recipeDot && view === 'chat' && (
              <>
                <span aria-hidden="true" className="switch__dot" />
                <span className="visually-hidden">has changes</span>
              </>
            )}
          </button>
          <button type="button" aria-pressed={view === 'chat'} onClick={() => setView('chat')}>
            Chat
          </button>
        </div>
        <button
          type="button"
          className="text-button text-button--muted"
          disabled={pending}
          onClick={startOver}
        >
          Start over
        </button>
      </header>
      <div className="cook__panes">
        <div className="cook__pane cook__pane--recipe">
          <RecipeCard
            recipe={recipe}
            now={now}
            before={beforeDisplay}
            beforeTotal={before?.total_minutes ?? null}
            tags={session.tags}
            servings={servings}
            units={units}
            timers={session.timers}
            clock={clock}
            canUndo={session.undo.length > 0}
            step={Math.min(session.step, now.steps.length - 1)}
            onServings={(next) => update((s) => ({ ...s, servings: next }))}
            onUnits={setUnits}
            onStart={() => update((s) => ({ ...s, cooking: true }))}
            onUndo={undo}
            onTimer={setTimer}
          />
        </div>
        <div className="cook__pane cook__pane--chat">{messages}</div>
      </div>
      {dock}
    </main>
  )
}
