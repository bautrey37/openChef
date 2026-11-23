import { Capacitor } from '@capacitor/core'
import { useCallback, useEffect, useRef, useState } from 'react'
import * as api from './api'
import { LoginScreen } from './screens/LoginScreen'
import { PantryScreen } from './screens/PantryScreen'
import { storage } from './storage'

type State =
  | { status: 'loading' }
  | { status: 'signedOut'; server: string }
  | { status: 'signedIn'; connection: api.Connection }

const DEFAULT_SERVER: string = import.meta.env.VITE_API_URL ?? ''

async function restoreSession(): Promise<State> {
  const server = (await storage.loadServer()) ?? DEFAULT_SERVER
  const token = await storage.loadToken()
  if (!token) return { status: 'signedOut', server }

  try {
    const { token: fresh } = await api.refresh({ server, token })
    await storage.saveToken(fresh)
    return { status: 'signedIn', connection: { server, token: fresh } }
  } catch (error) {
    if (api.isUnauthorized(error)) {
      await storage.clearToken()
      return { status: 'signedOut', server }
    }
    // Offline: keep the stored token; the screen shows the network error.
    return { status: 'signedIn', connection: { server, token } }
  }
}

export default function App({ requireServer = Capacitor.isNativePlatform() }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const restoreStarted = useRef(false)

  useEffect(() => {
    // StrictMode runs effects twice, and a second refresh would send an already-rotated token.
    if (restoreStarted.current) return
    restoreStarted.current = true
    restoreSession().then(setState)
  }, [])

  const handleLoggedIn = useCallback(async (connection: api.Connection) => {
    await storage.saveServer(connection.server)
    await storage.saveToken(connection.token)
    setState({ status: 'signedIn', connection })
  }, [])

  const signOut = useCallback(async () => {
    await storage.clearToken()
    setState((current) => ({
      status: 'signedOut',
      server: current.status === 'signedIn' ? current.connection.server : DEFAULT_SERVER,
    }))
  }, [])

  const handleLogout = useCallback(
    async (connection: api.Connection) => {
      await api.logout(connection).catch(() => undefined)
      await signOut()
    },
    [signOut],
  )

  switch (state.status) {
    case 'loading':
      return (
        <main className="screen screen--center">
          <p className="muted">Loading…</p>
        </main>
      )
    case 'signedOut':
      return (
        <LoginScreen
          initialServer={state.server}
          requireServer={requireServer}
          onLoggedIn={handleLoggedIn}
        />
      )
    case 'signedIn':
      return (
        <PantryScreen
          connection={state.connection}
          onUnauthorized={signOut}
          onLogout={() => handleLogout(state.connection)}
        />
      )
  }
}
