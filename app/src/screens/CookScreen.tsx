import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ApiError, type Connection, type Idea, type Units, isUnauthorized, takeTurn } from '../api'
import { useBack } from '../back'
import { Dock, Messages, type Toast } from '../cook/Chat'
import { CookMode } from '../cook/CookMode'
import { ArrowLeftIcon, ChatIcon, RecipeIcon } from '../cook/icons'
import { display } from '../cook/recipe'
import { RecipeCard } from '../cook/RecipeCard'
import {
  type Session,
  applyTurn,
  emptySession,
  keepChange,
  loadSession,
  newId,
  saveSession,
  shownServings,
  turnRequest,
  undoChange,
} from '../cook/session'
import { dailyLimitMessage } from '../dailyLimit'

type Props = {
  connection: Connection
  units: Units | null
  onUnauthorized: () => void
}

const STARTERS = ['What can I cook tonight?', 'Something quick', 'Use up what needs using']

type View = 'recipe' | 'chat'

const HINT_KEY = 'openchef.swipeHint'
const hintSeen = () => localStorage.getItem(HINT_KEY) !== null
const markHintSeen = () => localStorage.setItem(HINT_KEY, 'seen')

const isWide = () => window.matchMedia('(min-width: 900px)').matches

function turnErrorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return "Not sent. Can't reach the server."
  switch (error.aiProblem) {
    case 'not_configured':
      return "Recipes aren't set up yet: the server needs an Anthropic API key."
    case 'refused':
      return 'Claude declined that request. Try asking another way.'
    case 'daily_limit':
      return dailyLimitMessage()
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

export function CookScreen({ connection, units: householdUnits, onUnauthorized }: Props) {
  const [session, setSession] = useState<Session>(loadSession)
  const [view, setView] = useState<View>('recipe')
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [toast, setToast] = useState<Toast | null>(null)
  const [recipeDot, setRecipeDot] = useState(false)
  const [hint, setHint] = useState(false)
  const [clock, setClock] = useState(() => Date.now())
  const latest = useRef(session)
  const discarded = useRef<Session | null>(null)
  const viewRef = useRef(view)
  useLayoutEffect(() => {
    viewRef.current = view
  }, [view])
  const [chipsSlot] = useState(() => document.createElement('div'))
  const placeChips = useCallback((node: HTMLDivElement | null) => node?.append(chipsSlot), [chipsSlot])

  const show = useCallback((next: View) => {
    setView(next)
    if (next === 'recipe') setRecipeDot(false)
    if (next === 'chat') {
      markHintSeen()
      setHint(false)
    }
  }, [])

  const attachPanes = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return
      const element = node
      type Drag = { x: number; y: number; dx: number; velocity: number; at: number; horizontal?: boolean }
      let drag: Drag | null = null

      function start(event: TouchEvent) {
        const touch = event.touches[0]
        const onChips = event.target instanceof Element && event.target.closest('.chips')
        drag =
          event.touches.length === 1 && !onChips && !isWide()
            ? { x: touch.clientX, y: touch.clientY, dx: 0, velocity: 0, at: event.timeStamp }
            : null
      }

      function move(event: TouchEvent) {
        if (!drag) return
        const touch = event.touches[0]
        const dx = touch.clientX - drag.x
        if (drag.horizontal === undefined) {
          const dy = touch.clientY - drag.y
          if (Math.hypot(dx, dy) < 8) return
          drag.horizontal = Math.abs(dx) > Math.abs(dy)
          if (drag.horizontal) element.dataset.dragging = ''
        }
        if (!drag.horizontal) return
        event.preventDefault()
        const width = element.clientWidth
        const [min, max] = viewRef.current === 'chat' ? [0, width] : [-width, 0]
        const offset = dx < min ? min + (dx - min) / 4 : dx > max ? max + (dx - max) / 4 : dx
        drag.velocity = (offset - drag.dx) / Math.max(1, event.timeStamp - drag.at)
        drag.dx = offset
        drag.at = event.timeStamp
        element.style.setProperty('--drag', `${offset}px`)
      }

      function end() {
        const done = drag
        drag = null
        if (!done?.horizontal) return
        const width = element.clientWidth
        const toward = viewRef.current === 'chat' ? 1 : -1
        const moved = Math.min(1, (done.dx * toward) / width)
        const switching = moved > 1 / 3 || done.velocity * toward > 0.3
        const left = switching ? 1 - moved : Math.abs(moved)
        element.style.setProperty('--settle', `${Math.round(Math.min(250, Math.max(120, left * 300)))}ms`)
        delete element.dataset.dragging
        element.style.removeProperty('--drag')
        if (switching) flushSync(() => show(viewRef.current === 'chat' ? 'recipe' : 'chat'))
      }

      function settled() {
        element.style.removeProperty('--settle')
      }

      element.addEventListener('touchstart', start, { passive: true })
      element.addEventListener('touchmove', move, { passive: false })
      element.addEventListener('touchend', end)
      element.addEventListener('touchcancel', end)
      element.addEventListener('transitionend', settled)
      return () => {
        element.removeEventListener('touchstart', start)
        element.removeEventListener('touchmove', move)
        element.removeEventListener('touchend', end)
        element.removeEventListener('touchcancel', end)
        element.removeEventListener('transitionend', settled)
      }
    },
    [show],
  )

  const update = useCallback((change: (current: Session) => Session) => {
    latest.current = change(latest.current)
    setSession(latest.current)
  }, [])

  useEffect(() => saveSession(session), [session])

  useEffect(() => {
    if (householdUnits) update((s) => (s.units === householdUnits ? s : { ...s, units: householdUnits }))
  }, [householdUnits, update])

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

      if (changed && !hadRecipe) show('recipe')
      if (changed && hadRecipe && viewRef.current === 'chat') setRecipeDot(true)
      if (outcome?.role === 'assistant' && outcome.outcome.kind === 'opened') {
        if (viewRef.current === 'recipe' || !hadRecipe) {
          setToast({ text: turn.reply, action: hadRecipe ? 'undo' : null })
        }
      }
    } catch (error) {
      if (isUnauthorized(error)) return onUnauthorized()
      const failed = turnErrorMessage(error)
      update((s) => ({
        ...s,
        messages: s.messages.map((m) => (m.id === id && m.role === 'user' ? { ...m, failed } : m)),
      }))
      if (latest.current.recipe && viewRef.current === 'recipe' && !isWide()) {
        setToast({ text: failed, action: null })
      }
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
    show('recipe')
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

  const { recipe, before, units } = session
  const servings = shownServings(session)
  const now = useMemo(() => recipe && display(recipe, servings, units), [recipe, servings, units])
  const beforeDisplay = useMemo(
    () => before && display(before, servings, units),
    [before, servings, units],
  )

  const cooking = session.cooking && now !== null && now.steps.length > 0
  useBack(now !== null && !cooking && view === 'chat', () => show('recipe'))

  const workspace = now !== null && !cooking
  useEffect(() => {
    if (!workspace || view !== 'recipe' || hintSeen()) return
    if (isWide()) return
    const timeout = setTimeout(() => {
      markHintSeen()
      setHint(true)
    }, 600)
    return () => clearTimeout(timeout)
  }, [workspace, view])

  useEffect(() => {
    if (!hint) return
    const timeout = setTimeout(() => setHint(false), 4000)
    return () => clearTimeout(timeout)
  }, [hint])

  const chips = session.messages.length === 0 ? STARTERS : session.suggestions
  const reply = session.messages.findLast((m) => m.role === 'assistant')
  const change = before && reply && !pending && !toast ? reply.text : null
  const toggle =
    view === 'chat' ? (
      <button
        type="button"
        className="view-toggle"
        aria-label={recipeDot ? 'Recipe, has changes' : 'Recipe'}
        onClick={() => show('recipe')}
      >
        <RecipeIcon size={22} />
        {recipeDot && <span className="view-toggle__dot" />}
      </button>
    ) : (
      <button type="button" className="view-toggle" aria-label="Chat" onClick={() => show('chat')}>
        <ChatIcon size={22} />
      </button>
    )
  const dock = (
    <Dock
      lead={now && toggle}
      draft={draft}
      placeholder={recipe ? 'Change anything, or ask' : 'Ask for anything'}
      chips={chips}
      chipsSlot={workspace ? chipsSlot : undefined}
      pending={pending}
      toast={toast}
      onDraft={setDraft}
      onSend={send}
      onToastAction={handleToastAction}
      onDismissToast={() => setToast(null)}
      change={change}
      onUndoChange={undo}
      onKeepChange={() => update(keepChange)}
    />
  )
  const messages = (
    <Messages
      messages={session.messages}
      pending={pending}
      onPick={pick}
      onOpenRecipe={() => show('recipe')}
      onRetry={retry}
    />
  )

  if (!recipe || !now) {
    return (
      <main className="cook">
        <div className="cook__scroll">{messages}</div>
        {dock}
      </main>
    )
  }

  if (cooking) {
    return (
      <CookMode
        now={now}
        servings={servings}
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

  return (
    <main className={view === 'chat' ? 'cook cook--workspace cook--chat' : 'cook cook--workspace'}>
      <div
        ref={attachPanes}
        className={hint ? 'cook__panes cook__panes--nudge' : 'cook__panes'}
      >
        <div className="cook__pane cook__pane--recipe">
          <RecipeCard
            recipe={recipe}
            now={now}
            before={beforeDisplay}
            beforeTotal={before?.total_minutes ?? null}
            tags={session.tags}
            servings={servings}
            timers={session.timers}
            clock={clock}
            step={Math.min(session.step, now.steps.length - 1)}
            onServings={(next) => update((s) => ({ ...s, servings: next }))}
            onStart={() => update((s) => ({ ...s, cooking: true }))}
            onTimer={setTimer}
          />
        </div>
        <div className="cook__pane cook__pane--chat">
          <div className="cook__chat">
            {messages}
            <div className="cook__start-over">
              <button
                type="button"
                className="text-button text-button--muted"
                disabled={pending}
                onClick={startOver}
              >
                Start over
              </button>
            </div>
          </div>
          <div ref={placeChips} className="cook__chips" />
        </div>
      </div>
      {hint && (
        <div className="swipe-hint" aria-hidden="true">
          <span className="swipe-hint__pill">
            <ArrowLeftIcon size={18} strokeWidth={2.2} />
            Swipe for chat
          </span>
        </div>
      )}
      {dock}
    </main>
  )
}
