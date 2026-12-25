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
  requireServer: boolean
  onLoggedIn: (connection: Connection) => void
}

type Step =
  | { kind: 'start' }
  | { kind: 'email'; server: string }
  | { kind: 'code'; pending: PendingCode }

export function LoginScreen({ initialServer, requireServer, onLoggedIn }: Props) {
  const [step, setStep] = useState<Step>(() => {
    const pending = loadPendingCode()
    return pending ? { kind: 'code', pending } : { kind: 'start' }
  })
  const [address, setAddress] = useState(initialServer)

  function waitForCode(pending: PendingCode) {
    savePendingCode(pending)
    setStep({ kind: 'code', pending })
  }

  function askEmail(server: string) {
    savePendingCode(null)
    setStep({ kind: 'email', server })
  }

  function finish(connection: Connection) {
    savePendingCode(null)
    onLoggedIn(connection)
  }

  useBack(step.kind === 'code', () => step.kind === 'code' && askEmail(step.pending.server))
  useBack(step.kind === 'email' && requireServer, () => setStep({ kind: 'start' }))

  return (
    <main className="screen screen--center">
      <h1 className="brand">openChef</h1>
      {step.kind === 'code' && (
        <CodeForm
          pending={step.pending}
          onLoggedIn={finish}
          onOtherEmail={() => askEmail(step.pending.server)}
        />
      )}
      {step.kind === 'email' && (
        <>
          <EmailForm
            server={step.server}
            onSent={(email) => waitForCode({ server: step.server, email })}
          />
          {requireServer && (
            <button
              type="button"
              className="text-button text-button--muted login-back"
              onClick={() => setStep({ kind: 'start' })}
            >
              Back
            </button>
          )}
        </>
      )}
      {step.kind === 'start' &&
        (requireServer ? (
          <AddressForm
            initialServer={address}
            onEmail={(server) => {
              setAddress(server)
              askEmail(server)
            }}
            onLoggedIn={finish}
          />
        ) : (
          <BrowserLogin
            server={initialServer}
            onSent={(email) => waitForCode({ server: initialServer, email })}
            onLoggedIn={finish}
          />
        ))}
    </main>
  )
}
