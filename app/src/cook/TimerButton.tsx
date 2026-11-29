import { TimerIcon } from './icons'
import type { Timer } from './session'

type Props = {
  minutes: number
  timer: Timer | undefined
  clock: number
  marked?: boolean
  large?: boolean
  onChange: (minutes: number | null) => void
}

function remaining(ms: number) {
  const total = Math.ceil(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function TimerButton({ minutes, timer, clock, marked, large, onChange }: Props) {
  if (!timer) {
    return (
      <button
        type="button"
        className={`timer${large ? ' timer--large' : ''}${marked ? ' timer--marked' : ''}`}
        aria-label={`Start a ${minutes} minute timer`}
        onClick={() => onChange(minutes)}
      >
        <TimerIcon size={16} strokeWidth={2.2} />
        {large ? `Start ${minutes} min timer` : `${minutes} min`}
      </button>
    )
  }

  const left = timer.endsAt - clock
  const done = left <= 0
  return (
    <div className={`timer-running${done ? ' timer-running--done' : ''}`} role="status">
      <TimerIcon size={16} strokeWidth={2.2} />
      <span className="timer-running__label">
        {done ? "Time's up" : `${remaining(left)} left`}
      </span>
      <button type="button" className="timer-running__stop" onClick={() => onChange(null)}>
        {done ? 'Dismiss' : 'Stop'}
      </button>
    </div>
  )
}
