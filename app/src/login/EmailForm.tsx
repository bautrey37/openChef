import { type FormEvent, type ReactNode, useId, useState } from 'react'
import { requestCode } from '../api'
import { emailError } from './errors'
import { useAttempt } from './useAttempt'

type Props = {
  server: string
  children?: ReactNode
  onSent: (email: string) => void
}

export function EmailForm({ server, children, onSent }: Props) {
  const [email, setEmail] = useState('')
  const { busy, error, setError, attempt } = useAttempt()
  const id = useId()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const address = email.trim()
    if (!/^\S+@\S+$/.test(address)) return setError('Enter your email address.')
    void attempt(
      () => requestCode(server, address),
      () => onSent(address),
      emailError,
    )
  }

  return (
    <form className="card form" onSubmit={submit} noValidate>
      {children}
      <div className="field">
        <label htmlFor={id}>Email</label>
        <input
          id={id}
          type="email"
          autoComplete="email"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button type="submit" className="button button--primary" disabled={busy}>
        {busy ? 'Sending…' : 'Email me a code'}
      </button>
    </form>
  )
}
