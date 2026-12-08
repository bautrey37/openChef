import { useEffect, useState } from 'react'
import { ApiError, type Connection, type Pantry, getPantry, isUnauthorized, savePantry } from '../api'
import { PantryUpdate } from '../pantry/PantryUpdate'

type Props = {
  connection: Connection
  onUnauthorized: () => void
}

const HEADINGS = 'Staples\n\n\nUse up\n\n\nSwaps\n'

const PLACEHOLDER = [
  'Staples (always in the kitchen)',
  'rice, oats, olive oil, garlic',
  '',
  'Use up (cook these first)',
  'spinach, half a lemon',
  '',
  "Swaps (and where each one doesn't work)",
  'honey for sugar, not in baking',
].join('\n')

function formatSavedAt(iso: string) {
  return new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}

function saveErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.fieldErrors.text) {
    return `Not saved: the text ${error.fieldErrors.text.join(', ')}.`
  }
  return "Not saved. Can't reach the server."
}

export function PantryScreen({ connection, onUnauthorized }: Props) {
  const [saved, setSaved] = useState<Pantry | null>(null)
  const [text, setText] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    getPantry(connection).then(
      (pantry) => {
        if (!active) return
        setSaved(pantry)
        setText(pantry.text)
      },
      (error) => {
        if (!active) return
        if (isUnauthorized(error)) onUnauthorized()
        else setLoadFailed(true)
      },
    )

    return () => {
      active = false
    }
  }, [connection, onUnauthorized, loadAttempt])

  function retryLoad() {
    setLoadFailed(false)
    setLoadAttempt((n) => n + 1)
  }

  async function save(next: string) {
    setSaving(true)
    setSaveError(null)
    try {
      setSaved(await savePantry(connection, next))
    } catch (error) {
      if (isUnauthorized(error)) return onUnauthorized()
      setSaveError(saveErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const dirty = saved !== null && text !== saved.text
  let status = 'Nothing saved yet'
  if (saving) status = 'Saving…'
  else if (saveError) status = saveError
  else if (dirty) status = 'Unsaved changes'
  else if (saved?.updated_at) status = `Saved ${formatSavedAt(saved.updated_at)}`

  return (
    <main className="screen">
      <h1>Pantry</h1>

      {loadFailed ? (
        <div className="card notice" role="alert">
          <p>Can't load the pantry. Check that the server is reachable.</p>
          <button type="button" className="button" onClick={retryLoad}>
            Try again
          </button>
        </div>
      ) : saved === null ? (
        <p className="muted">Loading…</p>
      ) : (
        <>
          <p className="muted">
            Three parts: staples, use up and swaps. Every recipe request reads this text as written.
          </p>
          <PantryUpdate
            connection={connection}
            text={text}
            saving={saving}
            onApply={(next) => {
              setText(next)
              save(next)
            }}
            onUnauthorized={onUnauthorized}
          />
          <textarea
            className="pantry-text"
            aria-label="Pantry text"
            placeholder={PLACEHOLDER}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          {text === '' && (
            <button type="button" className="button" onClick={() => setText(HEADINGS)}>
              Add the three headings
            </button>
          )}
          <div className="savebar">
            <span className={saveError ? 'status status--error' : 'status'} role="status">
              {status}
            </span>
            <button
              type="button"
              className="button button--primary"
              disabled={!dirty || saving}
              onClick={() => save(text)}
            >
              Save
            </button>
          </div>
        </>
      )}
    </main>
  )
}
