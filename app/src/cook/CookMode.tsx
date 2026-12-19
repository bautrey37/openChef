import { type TouchEvent, useEffect, useRef, useState } from 'react'
import { useBack } from '../back'
import { BackIcon, CheckIcon } from './icons'
import { type Display, type Row, duration } from './recipe'
import type { Timer } from './session'
import { TimerButton } from './TimerButton'

type Props = {
  now: Display
  servings: number
  unitsLabel: string
  step: number
  timers: Record<string, Timer>
  clock: number
  onStep: (step: number) => void
  onTimer: (key: string, minutes: number | null) => void
  onBack: () => void
  onDone: () => void
}

function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let stopped = false

    const request = () => {
      if (document.visibilityState !== 'visible' || !navigator.wakeLock) return
      navigator.wakeLock.request('screen').then(
        (sentinel) => {
          if (stopped) sentinel.release()
          else lock = sentinel
        },
        () => undefined,
      )
    }

    request()
    document.addEventListener('visibilitychange', request)
    return () => {
      stopped = true
      lock?.release()
      document.removeEventListener('visibilitychange', request)
    }
  }, [])
}

function usesFor(now: Display, keys: string[]): { label: string; rows: Row[] } | null {
  if (keys.length === 0) return null
  const rows = now.groups.flatMap((group) => group.items).filter((row) => keys.includes(row.key))
  if (rows.length === 0) return null
  const groups = now.groups.filter((group) => group.items.some((row) => keys.includes(row.key)))
  return { label: groups.length === 1 && now.groups.length > 1 ? groups[0].name : 'You need', rows }
}

export function CookMode({ now, servings, unitsLabel, step, timers, clock, ...props }: Props) {
  const [showIngredients, setShowIngredients] = useState(false)
  const currentStep = useRef<HTMLLIElement>(null)
  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  useWakeLock()
  useBack(true, props.onBack)

  const total = now.steps.length
  const current = Math.min(step, total - 1)
  const atEnd = current === total - 1

  useEffect(() => {
    currentStep.current?.scrollIntoView?.({ block: 'nearest' })
  }, [current, showIngredients])

  function handleTouchStart(event: TouchEvent) {
    const touch = event.touches[0]
    swipeStart.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null
  }

  function handleTouchEnd(event: TouchEvent) {
    const start = swipeStart.current
    swipeStart.current = null
    if (!start || showIngredients) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return
    if (dx < 0 && !atEnd) props.onStep(current + 1)
    if (dx > 0 && current > 0) props.onStep(current - 1)
  }

  return (
    <main className="cook-mode">
      <header className="cook-mode__header">
        <div className="cook-mode__bar">
          <button type="button" className="icon-button icon-button--plain" aria-label="Back to recipe" onClick={props.onBack}>
            <BackIcon size={22} />
          </button>
          <div className="cook-mode__heading">
            <h1>{now.title}</h1>
            <span className="muted">
              Step {current + 1} of {total}
            </span>
          </div>
        </div>
        <div className="progress" aria-hidden="true">
          <div className="progress__fill" style={{ width: `${((current + 1) / total) * 100}%` }} />
        </div>
      </header>

      <div className="cook-mode__body" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
        {showIngredients ? (
          <section className="card cook-mode__ingredients" aria-label="Ingredients">
            <p className="muted">
              {servings} {servings === 1 ? 'serving' : 'servings'}, {unitsLabel}
            </p>
            {now.groups.map((group) => (
              <div key={group.key}>
                <h2 className="group-name">{group.name}</h2>
                <ul className="rows">
                  {group.items.map((row) => (
                    <li key={row.key} className="row">
                      <span className="row__amount">{row.amount}</span>
                      <span className="row__name">{row.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ) : (
          <ol className="cook-steps">
            {now.steps.map((item, index) => {
              if (index < current) {
                return (
                  <li key={item.key} className="cook-step cook-step--done">
                    <CheckIcon size={18} />
                    <span>{item.title}</span>
                    <span className="visually-hidden">done</span>
                  </li>
                )
              }
              if (index > current) {
                return (
                  <li key={item.key} className="cook-step cook-step--upcoming">
                    <span className="cook-step__number">{index + 1}</span>
                    <span>{item.title}</span>
                    {item.timer > 0 && <span className="muted">{duration(item.timer)}</span>}
                  </li>
                )
              }
              const uses = usesFor(now, item.uses)
              return (
                <li key={item.key} ref={currentStep} className="card cook-step--current" aria-current="step">
                  <div className="cook-step__head">
                    <span className="cook-step__big-number">{index + 1}</span>
                    <h2>{item.title}</h2>
                  </div>
                  <p className="cook-step__text">{item.text}</p>
                  {uses && (
                    <div className="cook-step__uses">
                      <h3 className="group-name">{uses.label}</h3>
                      <ul className="rows">
                        {uses.rows.map((row) => (
                          <li key={row.key} className="row">
                            <span className="row__amount">{row.amount}</span>
                            <span className="row__name">{row.name}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {item.timer > 0 && (
                    <TimerButton
                      large
                      minutes={item.timer}
                      timer={timers[item.key]}
                      clock={clock}
                      onChange={(minutes) => props.onTimer(item.key, minutes)}
                    />
                  )}
                </li>
              )
            })}
          </ol>
        )}
      </div>

      <footer className="cook-mode__footer">
        <button
          type="button"
          className="button cook-mode__previous"
          aria-label="Previous step"
          disabled={current === 0}
          onClick={() => props.onStep(current - 1)}
        >
          <BackIcon size={22} />
        </button>
        <button
          type="button"
          className={showIngredients ? 'soft-button soft-button--on' : 'soft-button'}
          aria-pressed={showIngredients}
          onClick={() => setShowIngredients((shown) => !shown)}
        >
          Ingredients
        </button>
        {atEnd ? (
          <button type="button" className="button button--primary" onClick={props.onDone}>
            Done cooking
          </button>
        ) : (
          <button type="button" className="button button--primary" onClick={() => props.onStep(current + 1)}>
            Next step
          </button>
        )}
      </footer>
    </main>
  )
}
