import type { Recipe } from '../api'
import { ClockIcon, MinusIcon, PlusIcon } from './icons'
import {
  type Diffed,
  type Display,
  NOTE_FIELDS,
  type Seg,
  STEP_FIELDS,
  type Units,
  diffByKey,
  diffGroups,
  duration,
  wordDiff,
} from './recipe'
import type { Timer } from './session'
import { TimerButton } from './TimerButton'

type Props = {
  recipe: Recipe
  now: Display
  before: Display | null
  beforeTotal: number | null
  tags: Record<string, string>
  servings: number
  units: Units
  timers: Record<string, Timer>
  clock: number
  canUndo: boolean
  step: number
  onServings: (servings: number) => void
  onUnits: (units: Units) => void
  onStart: () => void
  onUndo: () => void
  onTimer: (key: string, minutes: number | null) => void
}

export const MIN_SERVINGS = 1
export const MAX_SERVINGS = 48

function Marked({ segs }: { segs: Seg[] }) {
  return (
    <>
      {segs.map((seg, i) => {
        if (seg.kind === 'same') return <span key={i}>{seg.text}</span>
        if (seg.kind === 'rewrite') return <ins key={i} className="mark">{seg.text}</ins>
        return (
          <span key={i}>
            {seg.old && <del className="strike">{seg.old}</del>}
            {seg.old && seg.add && ' '}
            {seg.add && <ins className="mark">{seg.add}</ins>}
          </span>
        )
      })}
    </>
  )
}

function changedText<T>(item: Diffed<T>, field: keyof T) {
  const now = String(item[field])
  return wordDiff(item.status === 'changed' && item.prev ? String(item.prev[field]) : null, now)
}

function Tag({ text, fresh }: { text: string; fresh: boolean }) {
  return <span className={fresh ? 'pill pill--new' : 'pill'}>{text}</span>
}

export function RecipeCard(props: Props) {
  const { recipe, now, before, tags, servings, units } = props
  const marking = before !== null
  const groups = diffGroups(now, before)
  const steps = diffByKey(now.steps, before?.steps ?? null, STEP_FIELDS)
  const notes = diffByKey(now.notes, before?.notes ?? null, NOTE_FIELDS)
  const useUp = recipe.uses_up.map((item) => item.toLowerCase())
  const isUseUp = (name: string) => useUp.some((item) => name.toLowerCase().includes(item))
  const numbers = steps.reduce<string[]>((labels, step) => {
    const shown = labels.filter((label) => label !== '·').length
    return [...labels, step.status === 'removed' ? '·' : String(shown + 1)]
  }, [])

  return (
    <article className="recipe card">
      <header className="recipe__header">
        <h1 className="recipe__title">
          <Marked segs={wordDiff(before?.title ?? null, now.title)} />
        </h1>
        <p className="recipe__description">
          <Marked segs={wordDiff(before?.description ?? null, now.description)} />
        </p>
        <p className="recipe__facts">
          <span
            className={
              props.beforeTotal !== null && props.beforeTotal !== recipe.total_minutes
                ? 'pill pill--icon pill--marked'
                : 'pill pill--icon'
            }
          >
            <ClockIcon size={15} />
            About {duration(recipe.total_minutes)}
          </span>
          {recipe.uses_up.length > 0 && (
            <span className="pill pill--useup">Uses up {recipe.uses_up.join(', ')}</span>
          )}
        </p>
      </header>

      <div className="recipe__controls">
        <div className="recipe__servings">
          <button
            type="button"
            className="icon-button"
            aria-label="Fewer servings"
            disabled={servings <= MIN_SERVINGS}
            onClick={() => props.onServings(servings - 1)}
          >
            <MinusIcon size={18} strokeWidth={2.2} />
          </button>
          <span className="recipe__count" aria-live="polite">
            {servings}
          </span>
          <button
            type="button"
            className="icon-button"
            aria-label="More servings"
            disabled={servings >= MAX_SERVINGS}
            onClick={() => props.onServings(servings + 1)}
          >
            <PlusIcon size={18} strokeWidth={2.2} />
          </button>
          <span className="recipe__servings-label">{servings === 1 ? 'serving' : 'servings'}</span>
          <button
            type="button"
            className="soft-button"
            aria-label={units === 'metric' ? 'Units: metric. Switch to US' : 'Units: US. Switch to metric'}
            onClick={() => props.onUnits(units === 'metric' ? 'us' : 'metric')}
          >
            {units === 'metric' ? 'Metric' : 'US'}
          </button>
        </div>
        <button type="button" className="button button--primary button--wide" onClick={props.onStart}>
          {props.step > 0 ? `Resume at step ${props.step + 1}` : 'Start cooking'}
        </button>
        {marking && (
          <div className="recipe__legend">
            <span aria-hidden="true" className="recipe__swatch" />
            <span>Marked: what your last message changed</span>
            {props.canUndo && (
              <button type="button" className="text-button" onClick={props.onUndo}>
                Undo
              </button>
            )}
          </div>
        )}
      </div>

      <section className="recipe__section" aria-labelledby="recipe-ingredients">
        <h2 id="recipe-ingredients">Ingredients</h2>
        <div className="recipe__groups">
          {groups.map((group) => (
            <div key={group.key}>
              {groups.length > 1 && <h3 className="group-name">{group.name}</h3>}
              <ul className="rows">
                {group.items.map((row) => (
                  <li key={row.key} className="row">
                    {row.status === 'removed' ? (
                      <>
                        <del className="strike row__body">
                          <span className="row__amount">{row.amount}</span>
                          <span>{row.name}</span>
                        </del>
                        {tags[row.key] && <Tag text={tags[row.key]} fresh={false} />}
                      </>
                    ) : row.status === 'new' ? (
                      <>
                        <ins className="mark mark--row row__body">
                          <span className="row__amount">{row.amount}</span>
                          <span>{row.name}</span>
                        </ins>
                        {tags[row.key] && <Tag text={tags[row.key]} fresh />}
                      </>
                    ) : (
                      <>
                        <span className="row__amount">
                          <Marked segs={changedText(row, 'amount')} />
                        </span>
                        <span className="row__name">
                          <Marked segs={changedText(row, 'name')} />
                        </span>
                        {isUseUp(row.name) && <span className="pill pill--useup">Use up</span>}
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="recipe__section" aria-labelledby="recipe-steps">
        <h2 id="recipe-steps">Steps</h2>
        <ol className="steps">
          {steps.map((step, index) => {
            const timerChanged = step.status === 'changed' && step.prev?.timer !== step.timer
            return (
              <li key={step.key} className="step">
                <span className="step__number">{numbers[index]}</span>
                <div className="step__body">
                  {step.status === 'new' || step.status === 'removed' ? (
                    <p>
                      {step.status === 'new' ? (
                        <ins className="mark">
                          <strong>{step.title}.</strong> {step.text}
                        </ins>
                      ) : (
                        <del className="strike">
                          <strong>{step.title}.</strong> {step.text}
                        </del>
                      )}
                    </p>
                  ) : (
                    <p>
                      <strong className="step__title">
                        <Marked segs={changedText(step, 'title')} />
                      </strong>
                      <span className="step__text">
                        <Marked segs={changedText(step, 'text')} />
                      </span>
                    </p>
                  )}
                  {step.timer > 0 && step.status !== 'removed' && (
                    <TimerButton
                      minutes={step.timer}
                      timer={props.timers[step.key]}
                      clock={props.clock}
                      marked={timerChanged}
                      onChange={(minutes) => props.onTimer(step.key, minutes)}
                    />
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </section>

      {notes.length > 0 && (
        <section className="recipe__notes" aria-labelledby="recipe-notes">
          <h2 id="recipe-notes">Notes</h2>
          {notes.map((note) => (
            <p key={note.key}>
              {note.status === 'new' ? (
                <ins className="mark">
                  <strong>{note.label}:</strong> {note.text}
                </ins>
              ) : note.status === 'removed' ? (
                <del className="strike">
                  <strong>{note.label}:</strong> {note.text}
                </del>
              ) : (
                <>
                  <strong>
                    <Marked segs={changedText(note, 'label')} />:
                  </strong>{' '}
                  <Marked segs={changedText(note, 'text')} />
                </>
              )}
            </p>
          ))}
        </section>
      )}
    </article>
  )
}
