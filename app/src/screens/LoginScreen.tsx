import { type FormEvent, useId, useState } from 'react'
import { ApiError, type Connection, login } from '../api'

type Props = {
  initialServer: string
  requireServer: boolean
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

function loginErrorMessage(error: unknown) {
  if (!(error instanceof ApiError)) {
    return "Can't reach the server. Check the address and that Tailscale is on."
  }
  if (error.status === 400 || error.status === 401) return 'Wrong email or password.'
  return `The server had a problem (${error.status}). Try again.`
}

export function LoginScreen({ initialServer, requireServer, onLoggedIn }: Props) {
  const [server, setServer] = useState(initialServer)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const id = useId()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const address = server.trim()

    if (requireServer && !address) return setError("Enter your server's address.")
    if (address && !isHttpUrl(address)) {
      return setError('Enter the full server address, starting with https://')
    }

    setError(null)
    setSubmitting(true)
    try {
      const { token } = await login(address, email.trim(), password)
      onLoggedIn({ server: address, token })
    } catch (caught) {
      setError(loginErrorMessage(caught))
      setSubmitting(false)
    }
  }

  return (
    <main className="screen screen--center">
      <h1 className="brand">OpenChef</h1>
      <form className="card form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor={`${id}-server`}>Server address</label>
          <input
            id={`${id}-server`}
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="https://kitchen.your-tailnet.ts.net"
            aria-describedby={`${id}-server-hint`}
            value={server}
            onChange={(event) => setServer(event.target.value)}
          />
          <p id={`${id}-server-hint`} className="hint">
            {requireServer
              ? "Your OpenChef server's Tailscale address."
              : 'Leave empty when OpenChef serves this page.'}
          </p>
        </div>
        <div className="field">
          <label htmlFor={`${id}-email`}>Email</label>
          <input
            id={`${id}-email`}
            type="email"
            autoComplete="username"
            autoCapitalize="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-password`}>Password</label>
          <input
            id={`${id}-password`}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button type="submit" className="button button--primary" disabled={submitting}>
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>
    </main>
  )
}
