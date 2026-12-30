import { type FormEvent, useId, useState } from 'react'
import { type Connection, loginWithCode, requestCode } from '../api'
import { codeError } from './errors'
import type { PendingCode } from './pendingCode'
import { useAttempt } from './useAttempt'

const LENGTH = 6

type Props = {
  pending: PendingCode
  onLoggedIn: (connection: Connection, email: string) => void
  onOtherEmail: () => void
}

export function CodeForm({ pending: { server, email }, onLoggedIn, onOtherEmail }: Props) {
  const [code, setCode] = useState('')
  const [resent, setResent] = useState(false)
  const { busy, error, setError, attempt } = useAttempt()
  const id = useId()

  function logIn(digits: string) {
    if (busy) return
    if (digits.length !== LENGTH) return setError(`Enter the ${LENGTH} digits from the email.`)
    setResent(false)
    void attempt(
      () => loginWithCode(server, email, digits),
      (answer) => onLoggedIn({ server, token: answer.token }, answer.email ?? email),
      codeError,
    )
  }

  function change(value: string) {
    const digits = value.replace(/\D/g, '').slice(0, LENGTH)
    setCode(digits)
    if (digits.length === LENGTH && digits !== code) logIn(digits)
  }

  function sendAgain() {
    setResent(false)
    void attempt(
      () => requestCode(server, email),
      () => {
        setCode('')
        setResent(true)
      },
      codeError,
    )
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    logIn(code)
  }

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <p>
        If <strong className="login-email">{email}</strong> has been invited, a code is on its way.
      </p>
      <div className="field">
        <label htmlFor={id}>6-digit code</label>
        <input
          id={id}
          className="code-input"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          placeholder="000000"
          value={code}
          readOnly={busy}
          onChange={(event) => change(event.target.value)}
        />
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {resent && (
        <p role="status" className="hint">
          Sent. Only the newest code works.
        </p>
      )}
      <button type="submit" className="button button--primary" disabled={busy}>
        Log in
      </button>
      <div className="login-links">
        <button type="button" className="text-button" disabled={busy} onClick={sendAgain}>
          Send a new code
        </button>
        <button type="button" className="text-button" onClick={onOtherEmail}>
          Use a different email
        </button>
      </div>
    </form>
  )
}
