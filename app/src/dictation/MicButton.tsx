import { MicIcon } from '../cook/icons'

type Props = { listening: boolean; onToggle: () => void }

export function MicButton({ listening, onToggle }: Props) {
  return (
    <button type="button" className="mic" aria-label="Dictate" aria-pressed={listening} onClick={onToggle}>
      <MicIcon size={20} strokeWidth={2.2} />
    </button>
  )
}
