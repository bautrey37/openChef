import { useEffect, useRef, useState } from 'react'
import {
  ApiError,
  type Connection,
  type Equipment,
  type Settings,
  type SettingsChanges,
  type Units,
  getSettings,
  isUnauthorized,
  saveSettings,
} from '../api'
import { useBack } from '../back'
import { AboutRow, AboutScreen } from './AboutScreen'

type Props = {
  connection: Connection
  email: string | null
  shown: boolean
  onUnauthorized: () => void
  onUnits: (units: Units) => void
  onLogout: () => void
}

const EQUIPMENT: { value: Equipment; label: string }[] = [
  { value: 'oven', label: 'Oven' },
  { value: 'stovetop', label: 'Stovetop' },
  { value: 'microwave', label: 'Microwave' },
  { value: 'blender', label: 'Blender' },
  { value: 'slow_cooker', label: 'Slow cooker' },
  { value: 'air_fryer', label: 'Air fryer' },
]

const UNITS: { value: Units; label: string; detail: string }[] = [
  { value: 'metric', label: 'Metric', detail: 'Grams and millilitres' },
  { value: 'us', label: 'US', detail: 'Cups, ounces and pounds' },
]

const MAX_HOUSEHOLD = 20

function formatSavedAt(iso: string) {
  return new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}

function saveErrorMessage(error: unknown) {
  if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
    const reasons = Object.entries(error.fieldErrors).map(
      ([field, messages]) => `${field.replace('_', ' ')} ${messages.join(', ')}`,
    )
    return `Not saved: ${reasons.join('; ')}.`
  }
  return "Not saved. Can't reach the server, so the change was undone."
}

export function SettingsScreen({ connection, email, shown, onUnauthorized, onUnits, onLogout }: Props) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const confirmed = useRef<Settings | null>(null)
  const queue = useRef<Promise<void>>(Promise.resolve())
  const inFlight = useRef(0)
  const [about, setAbout] = useState(false)

  useBack(shown && about, () => setAbout(false))

  useEffect(() => {
    let active = true

    getSettings(connection).then(
      (loaded) => {
        if (!active) return
        confirmed.current = loaded
        setSettings(loaded)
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

  const units = settings?.units
  useEffect(() => {
    if (units) onUnits(units)
  }, [units, onUnits])

  function retryLoad() {
    setLoadFailed(false)
    setLoadAttempt((n) => n + 1)
  }

  function save(changes: SettingsChanges) {
    setSettings((current) => current && { ...current, ...changes })
    setSaveError(null)
    setSaving(true)
    inFlight.current += 1

    queue.current = queue.current.then(async () => {
      try {
        confirmed.current = await saveSettings(connection, changes)
      } catch (error) {
        if (isUnauthorized(error)) return onUnauthorized()
        setSaveError(saveErrorMessage(error))
      } finally {
        inFlight.current -= 1
        if (inFlight.current === 0) {
          setSaving(false)
          setSettings(confirmed.current)
        }
      }
    })
  }

  let status = 'Changes save as you make them.'
  if (saving) status = 'Saving…'
  else if (saveError) status = saveError
  else if (settings?.updated_at) status = `Saved ${formatSavedAt(settings.updated_at)}`

  if (about) return <AboutScreen onBack={() => setAbout(false)} />

  return (
    <main className="screen">
      <h1>Settings</h1>

      {loadFailed ? (
        <div className="card notice" role="alert">
          <p>Can't load your settings. Check that the server is reachable.</p>
          <button type="button" className="button" onClick={retryLoad}>
            Try again
          </button>
        </div>
      ) : settings === null ? (
        <p className="muted">Loading…</p>
      ) : (
        <div className="card settings-card">
          <section className="settings-section settings-row" aria-labelledby="household">
            <div>
              <h2 id="household">Household</h2>
              <p className="muted">
                {`Cooking for ${settings.household_size} ${settings.household_size === 1 ? 'person' : 'people'}`}
              </p>
            </div>
            <div className="stepper">
              <button
                type="button"
                aria-label="Fewer people"
                disabled={settings.household_size <= 1}
                onClick={() => save({ household_size: settings.household_size - 1 })}
              >
                −
              </button>
              <button
                type="button"
                aria-label="More people"
                disabled={settings.household_size >= MAX_HOUSEHOLD}
                onClick={() => save({ household_size: settings.household_size + 1 })}
              >
                +
              </button>
            </div>
          </section>

          <section className="settings-section settings-row" aria-labelledby="units">
            <div>
              <h2 id="units">Units</h2>
              <p className="muted">{UNITS.find((item) => item.value === settings.units)?.detail}</p>
            </div>
            <div className="choice">
              {UNITS.map((item) => {
                const chosen = settings.units === item.value
                return (
                  <button
                    key={item.value}
                    type="button"
                    className={chosen ? 'soft-button soft-button--on' : 'soft-button'}
                    aria-pressed={chosen}
                    onClick={() => chosen || save({ units: item.value })}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>
          </section>

          <fieldset className="settings-section">
            <legend className="settings-label">Equipment</legend>
            <div className="equipment">
              {EQUIPMENT.map((item) => {
                const checked = settings.equipment.includes(item.value)
                return (
                  <label key={item.value} className="equipment__item">
                    <input
                      type="checkbox"
                      name="equipment"
                      value={item.value}
                      checked={checked}
                      onChange={() => {
                        const next = EQUIPMENT.map((e) => e.value).filter((value) =>
                          value === item.value ? !checked : settings.equipment.includes(value),
                        )
                        save({ equipment: next })
                      }}
                    />
                    {item.label}
                  </label>
                )
              })}
            </div>
          </fieldset>
        </div>
      )}

      <AboutRow onOpen={() => setAbout(true)} />

      {settings && (
        <>
          <section className="settings-section settings-account" aria-labelledby="account">
            <h2 id="account">Account</h2>
            <div className="settings-row">
              <span className="muted settings-email">{email ?? 'Logged in with Tailscale'}</span>
              <button type="button" className="button" onClick={onLogout}>
                Log out
              </button>
            </div>
          </section>

          <div className="savebar">
            <span className={saveError ? 'status status--error' : 'status'} role="status">
              {status}
            </span>
          </div>
        </>
      )}
    </main>
  )
}
