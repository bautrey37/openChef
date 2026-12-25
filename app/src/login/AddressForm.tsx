import { type FormEvent, useId, useState } from 'react'
import { type Connection, login, signInMethod } from '../api'
import { connectError } from './errors'
import { useAttempt } from './useAttempt'

type Props = {
  initialServer: string
  onEmail: (server: string) => void
  onLoggedIn: (connection: Connection) => void
}

function isHttpUrl(value: string) {
  try {
    const { protocol } = new URL(value)
    return protocol === 'https:' || protocol === 'http:'
  } catch {
    return false
  }
}

export function AddressForm({ initialServer, onEmail, onLoggedIn }: Props) {
  const [address, setAddress] = useState(initialServer)
  const { busy, error, setError, attempt } = useAttempt(connectError)
  const id = useId()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const server = address.trim()
    if (!isHttpUrl(server)) return setError('Enter the full server address, starting with https://')
    void attempt(
      async () => ((await signInMethod(server)) === 'email' ? null : (await login(server)).token),
      (token) => (token === null ? onEmail(server) : onLoggedIn({ server, token })),
    )
  }

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor={id}>Server address</label>
        <input
          id={id}
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="https://openchef.example.com"
          value={address}
          onChange={(event) => setAddress(event.target.value)}
        />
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
