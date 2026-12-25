import { useState } from 'react'
import type { Connection } from '../api'
import { useBack } from '../back'
import { AddressForm } from '../login/AddressForm'
import { BrowserLogin } from '../login/BrowserLogin'
import { CodeForm } from '../login/CodeForm'
import { EmailForm } from '../login/EmailForm'
import { type PendingCode, loadPendingCode, savePendingCode } from '../login/pendingCode'

type Props = {
  initialServer: string
  /** The server the phone app offers email sign-in to. Null in a browser. */
  hostedServer: string | null
  /** The email is given only when it was used to sign in. */
  onLoggedIn: (connection: Connection, email?: string) => void
}

type Step =
  | { kind: 'browser' }
  | { kind: 'choice' }
  | { kind: 'address' }
  | { kind: 'email'; server: string }
  | { kind: 'code'; pending: PendingCode }

export function LoginScreen({ initialServer, hostedServer, onLoggedIn }: Props) {
  const ownServer = initialServer === hostedServer ? '' : initialServer
  const [step, setStep] = useState<Step>(() => {
    const pending = loadPendingCode()
    if (pending) return { kind: 'code', pending }
    if (hostedServer === null) return { kind: 'browser' }
    return { kind: ownServer ? 'address' : 'choice' }
  })
  const [address, setAddress] = useState(() =>
    step.kind === 'code' && step.pending.server !== hostedServer ? step.pending.server : ownServer,
  )

  function askEmail(server: string) {
    savePendingCode(null)
    setStep(server === hostedServer ? { kind: 'choice' } : { kind: 'email', server })
  }

  function waitForCode(server: string, email: string) {
    const pending = { server, email }
    savePendingCode(pending)
    setStep({ kind: 'code', pending })
  }

  function finish(connection: Connection, email?: string) {
    savePendingCode(null)
    onLoggedIn(connection, email)
  }

  let back: (() => void) | null = null
  if (step.kind === 'address') back = () => setStep({ kind: 'choice' })
  if (step.kind === 'email' && hostedServer !== null) back = () => setStep({ kind: 'address' })
  if (step.kind === 'code') back = () => askEmail(step.pending.server)
  useBack(back !== null, () => back?.())

  return (
    <main className="screen screen--center">
      <h1 className="brand">openChef</h1>
      {step.kind === 'browser' && (
        <BrowserLogin
          server={initialServer}
          onSent={(email) => waitForCode(initialServer, email)}
          onLoggedIn={finish}
        />
      )}
      {step.kind === 'choice' && hostedServer !== null && (
        <>
          <EmailForm server={hostedServer} onSent={(email) => waitForCode(hostedServer, email)}>
            <div>
              <h2 className="login-title">Sign in with email</h2>
              <p className="hint">Invite-only for now.</p>
            </div>
          </EmailForm>
          <div className="card form">
            <div>
              <h2 className="login-title">Use your own server</h2>
              <p className="hint">For an openChef server you or your household run.</p>
            </div>
            <button
              type="button"
              className="button button--primary"
              onClick={() => setStep({ kind: 'address' })}
            >
              Connect to my server
            </button>
          </div>
        </>
      )}
      {step.kind === 'address' && (
        <AddressForm
          initialServer={address}
          onEmail={(server) => {
            setAddress(server)
            askEmail(server)
          }}
          onLoggedIn={finish}
        />
      )}
      {step.kind === 'email' && (
        <EmailForm server={step.server} onSent={(email) => waitForCode(step.server, email)} />
      )}
      {step.kind === 'code' && (
        <CodeForm
          pending={step.pending}
          onLoggedIn={finish}
          onOtherEmail={() => askEmail(step.pending.server)}
        />
      )}
      {back && step.kind !== 'code' && (
        <button type="button" className="text-button text-button--muted login-back" onClick={back}>
          Back
        </button>
      )}
    </main>
  )
}
