import { type FormEvent, useState } from 'react'
import { ApiError, type Connection, type PantryProposal, isUnauthorized, proposePantry } from '../api'
import { SendIcon } from '../cook/icons'
import { dailyLimitMessage } from '../dailyLimit'
import { MicButton } from '../dictation/MicButton'
import { useDictation } from '../dictation/useDictation'
import { type PantryChange, type PantryEdits, pantryEdits } from './text'

type Props = {
  connection: Connection
  text: string
  saving: boolean
  onApply: (text: string) => void
  onUnauthorized: () => void
}

type Proposal = PantryProposal & { base: string }

const MAX_NOTE = 2000

const PART_LABEL: Record<PantryChange['part'], string> = {
  staples: 'Staples',
  useUp: 'Use up',
  swaps: 'Swaps',
  other: 'Other',
  headings: 'Headings',
}

function proposalErrorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return "Not sent. Can't reach the server."
  switch (error.aiProblem) {
    case 'not_configured':
      return "Pantry updates aren't set up yet: the server needs an Anthropic API key."
    case 'refused':
      return 'Claude declined that. Try saying it another way.'
    case 'daily_limit':
      return dailyLimitMessage()
    case 'unavailable':
      return "Couldn't reach Claude. Try again in a moment."
    case 'incomplete':
    case 'invalid_output':
      return "Claude's answer came back incomplete. Try again."
  }
  if (error.fieldErrors.text) return `Not sent: the pantry ${error.fieldErrors.text.join(', ')}.`
  if (error.status === 422) return 'Not sent: notes can be up to 2,000 characters.'
  return `The server had a problem (${error.status}). Try again.`
}

export function PantryUpdate({ connection, text, saving, onApply, onUnauthorized }: Props) {
  const [note, setNote] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [proposal, setProposal] = useState<Proposal | null>(null)
  const shown = proposal?.base === text ? proposal : null
  const dictation = useDictation(note, setNote, MAX_NOTE)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = note.trim()
    if (!message || pending) return
    dictation.cancel()
    setPending(true)
    setError(null)
    setProposal(null)
    try {
      setProposal({ ...(await proposePantry(connection, text, message)), base: text })
    } catch (failure) {
      if (isUnauthorized(failure)) return onUnauthorized()
      setError(proposalErrorMessage(failure))
    } finally {
      setPending(false)
    }
  }

  function apply(next: string) {
    setNote('')
    setProposal(null)
    onApply(next)
  }

  return (
    <section className="pantry-update" aria-label="Update the pantry">
      {pending && <p className="muted">Working out the changes…</p>}
      {(error ?? dictation.problem) && (
        <p className="status--error" role="alert">
          {error ?? dictation.problem}
        </p>
      )}
      {shown && (
        <ProposalCard
          reply={shown.reply}
          edits={pantryEdits(shown.base, shown.text)}
          saving={saving}
          onApply={() => apply(shown.text)}
          onDiscard={() => setProposal(null)}
        />
      )}
      <form className="composer" onSubmit={submit}>
        <input
          aria-label="What changed"
          value={note}
          placeholder="Bought eggs, used the lemon"
          autoComplete="off"
          maxLength={MAX_NOTE}
          onChange={(event) => setNote(event.target.value)}
        />
        {dictation.supported && <MicButton listening={dictation.listening} onToggle={dictation.toggle} />}
        <button type="submit" className="send" aria-label="Propose changes" disabled={pending || !note.trim()}>
          <SendIcon size={20} strokeWidth={2.2} />
        </button>
      </form>
    </section>
  )
}

type CardProps = {
  reply: string
  edits: PantryEdits
  saving: boolean
  onApply: () => void
  onDiscard: () => void
}

function ProposalCard({ reply, edits: { changes, restyled }, saving, onApply, onDiscard }: CardProps) {
  const unchanged = changes.length === 0 && !restyled
  return (
    <div className="card proposal">
      {reply && <p>{reply}</p>}
      {unchanged && <p className="muted">Nothing to change.</p>}
      {changes.length > 0 && (
        <ul className="proposal__parts">
          {changes.map(({ part, added, removed }) => (
            <li key={part}>
              <h2 className="proposal__part">{PART_LABEL[part]}</h2>
              <ul className="proposal__items" aria-label={`${PART_LABEL[part]} changes`}>
                {added.map((item, index) => (
                  <li key={`added-${index}`} className="pill pill--new">
                    + {item}
                  </li>
                ))}
                {removed.map((item, index) => (
                  <li key={`removed-${index}`} className="pill">
                    − <del className="strike">{item}</del>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      {restyled && (
        <p className="muted">
          {changes.length > 0 ? 'Also changes' : 'Only changes'} order, spacing or capitalization.
        </p>
      )}
      <div className="proposal__actions">
        {unchanged ? (
          <button type="button" className="button" onClick={onDiscard}>
            OK
          </button>
        ) : (
          <>
            <button type="button" className="button button--quiet" onClick={onDiscard}>
              Discard
            </button>
            <button type="button" className="button button--primary" disabled={saving} onClick={onApply}>
              Apply
            </button>
          </>
        )}
      </div>
    </div>
  )
}
