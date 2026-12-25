import { type FormEvent, useEffect, useState } from 'react'
import { type Connection, type SignInMethod, login, signInMethod } from '../api'
import { EmailForm } from './EmailForm'
import { connectError } from './errors'
import { useAttempt } from './useAttempt'

type Props = {
  server: string
  onSent: (email: string) => void
  onLoggedIn: (connection: Connection) => void
}

export function BrowserLogin({ server, onSent, onLoggedIn }: Props) {
  const [method, setMethod] = useState<SignInMethod | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [tries, setTries] = useState(0)

  useEffect(() => {
    let active = true
    signInMethod(server).then(
      (found) => active && setMethod(found),
      (error) => active && setProblem(connectError(error, server)),
    )
    return () => {
      active = false
    }
  }, [server, tries])

  if (problem) {
    return (
      <div className="card notice" role="alert">
        <p>{problem}</p>
        <button
          type="button"
          className="button"
          onClick={() => {
            setProblem(null)
            setTries((n) => n + 1)
          }}
        >
          Try again
        </button>
      </div>
    )
  }
  if (method === null) return <p className="muted login-loading">Loading…</p>
  if (method === 'email') return <EmailForm server={server} onSent={onSent} />
  return <TailscaleForm server={server} onLoggedIn={onLoggedIn} />
}

function TailscaleForm({ server, onLoggedIn }: Pick<Props, 'server' | 'onLoggedIn'>) {
  const { busy, error, attempt } = useAttempt()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void attempt(
      () => login(server),
      ({ token }) => onLoggedIn({ server, token }),
      (caught) => connectError(caught, server),
    )
  }

  return (
    <form className="card form" onSubmit={submit}>
      <p className="hint">You log in with the Tailscale account this device uses.</p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button type="submit" className="button button--primary" disabled={busy}>
        {busy ? 'Logging in…' : 'Log in'}
      </button>
    </form>
  )
}
