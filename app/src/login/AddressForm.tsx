import { type FormEvent, useId, useState } from 'react'
import { type Connection, login, signInMethod } from '../api'
import { NAME_START, fromFullAddress, fromName, readName, tailscaleName } from './address'
import { connectError } from './errors'
import { useAttempt } from './useAttempt'

type Props = {
  initialServer: string
  onEmail: (server: string) => void
  onLoggedIn: (connection: Connection) => void
}

const addressField = {
  inputMode: 'url',
  autoCapitalize: 'off',
  autoCorrect: 'off',
  autoComplete: 'off',
  spellCheck: false,
} as const

export function AddressForm({ initialServer, onEmail, onLoggedIn }: Props) {
  const initialName = tailscaleName(initialServer)
  const [full, setFull] = useState(initialServer !== '' && initialName === null)
  const [name, setName] = useState(initialName ?? NAME_START)
  const [address, setAddress] = useState(initialName === null ? initialServer : '')
  const { busy, error, setError, attempt } = useAttempt()
  const id = useId()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const server = full ? fromFullAddress(address) : fromName(name)
    if (server === null) {
      return setError(
        full ? "Enter your server's address." : "Enter your server's name, a dot, then your tailnet's name.",
      )
    }
    void attempt(
      async () => ((await signInMethod(server)) === 'email' ? null : (await login(server)).token),
      (token) => (token === null ? onEmail(server) : onLoggedIn({ server, token })),
      (caught) => connectError(caught, server),
    )
  }

  function switchField() {
    setError(null)
    setFull(!full)
  }

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor={id}>Server address</label>
        {full ? (
          <input
            {...addressField}
            key="full"
            id={id}
            placeholder="https://openchef.example.com"
            aria-describedby={`${id}-hint`}
            value={address}
            onChange={(event) => setAddress(event.target.value)}
          />
        ) : (
          <div className="address-field">
            <span>https://</span>
            <input
              {...addressField}
              key="name"
              id={id}
              aria-describedby={`${id}-hint`}
              value={name}
              onChange={(event) => setName(readName(event.target.value))}
            />
            <span>.ts.net</span>
          </div>
        )}
        <p id={`${id}-hint`} className="hint">
          {full
            ? 'The full address you open openChef at in a browser.'
            : "Your server's name, a dot, then your tailnet's name."}
        </p>
        <button type="button" className="text-button login-switch" onClick={switchField}>
          {full ? 'Use a Tailscale address' : 'Not on Tailscale?'}
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button type="submit" className="button button--primary" disabled={busy}>
        {busy ? 'Connecting…' : 'Connect'}
      </button>
    </form>
  )
}
