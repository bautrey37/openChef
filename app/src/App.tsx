import { Capacitor } from '@capacitor/core'
import { useCallback, useEffect, useRef, useState } from 'react'
import * as api from './api'
import { useBack } from './back'
import { clearSession } from './cook/session'
import { HOSTED_SERVER, fromStored, toStored } from './hosted'
import { CookScreen } from './screens/CookScreen'
import { LoginScreen } from './screens/LoginScreen'
import { PantryScreen } from './screens/PantryScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { storage } from './storage'
import { type Tab, TabBar } from './TabBar'
import { checkForUpdate, useUpdate } from './update'

type State =
  | { status: 'loading' }
  | { status: 'signedOut'; server: string }
  | { status: 'signedIn'; connection: api.Connection; email: string | null }

const DEFAULT_SERVER: string = import.meta.env.VITE_API_URL ?? ''

async function restoreSession(requireServer: boolean, hosted: string): Promise<State> {
  // A browser always uses the server that served the page.
  const server =
    (requireServer && fromStored(await storage.loadServer(), hosted)) || DEFAULT_SERVER
  const token = await storage.loadToken()
  if (!token) return { status: 'signedOut', server }
  const email = await storage.loadEmail()

  try {
    const { token: fresh } = await api.refresh({ server, token })
    await storage.saveToken(fresh)
    return { status: 'signedIn', connection: { server, token: fresh }, email }
  } catch (error) {
    if (api.isUnauthorized(error)) {
      await storage.clearToken()
      await storage.clearEmail()
      return { status: 'signedOut', server }
    }
    // Offline: keep the stored token; the screen shows the network error.
    return { status: 'signedIn', connection: { server, token }, email }
  }
}

export default function App({
  requireServer = Capacitor.isNativePlatform(),
  hostedServer = HOSTED_SERVER,
}) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [tab, setTab] = useState<Tab>('cook')
  const [opened, setOpened] = useState<ReadonlySet<Tab>>(new Set(['cook']))
  const [units, setUnits] = useState<api.Units | null>(null)
  const restoreStarted = useRef(false)
  const update = useUpdate()

  useEffect(() => {
    // StrictMode runs effects twice, and a second refresh would send an already-rotated token.
    if (restoreStarted.current) return
    restoreStarted.current = true
    restoreSession(requireServer, hostedServer).then(setState)
  }, [requireServer, hostedServer])

  useEffect(() => {
    void checkForUpdate()
  }, [])

  const connection = state.status === 'signedIn' ? state.connection : null
  useEffect(() => {
    if (!connection) return
    let active = true
    api.getSettings(connection).then(
      (settings) => active && setUnits(settings.units),
      () => undefined,
    )
    return () => {
      active = false
    }
  }, [connection])

  const handleLoggedIn = useCallback(async (connection: api.Connection, email?: string) => {
    await storage.saveServer(toStored(connection.server, hostedServer))
    await storage.saveToken(connection.token)
    if (email) await storage.saveEmail(email)
    else await storage.clearEmail()
    setState({ status: 'signedIn', connection, email: email ?? null })
  }, [hostedServer])

  const signOut = useCallback(async () => {
    await storage.clearToken()
    await storage.clearEmail()
    clearSession()
    setUnits(null)
    setTab('cook')
    setOpened(new Set(['cook']))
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

  function selectTab(next: Tab) {
    setTab(next)
    setOpened((current) => (current.has(next) ? current : new Set([...current, next])))
  }

  useBack(state.status === 'signedIn' && tab !== 'cook', () => setTab('cook'))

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
          hostedServer={requireServer ? hostedServer : null}
          onLoggedIn={handleLoggedIn}
        />
      )
    case 'signedIn':
      return (
        <div className="shell">
          <div className="shell__view" hidden={tab !== 'cook'}>
            <CookScreen connection={state.connection} units={units} onUnauthorized={signOut} />
          </div>
          {opened.has('pantry') && (
            <div className="shell__view" hidden={tab !== 'pantry'}>
              <PantryScreen connection={state.connection} onUnauthorized={signOut} />
            </div>
          )}
          {opened.has('settings') && (
            <div className="shell__view" hidden={tab !== 'settings'}>
              <SettingsScreen
                connection={state.connection}
                email={state.email}
                shown={tab === 'settings'}
                onUnauthorized={signOut}
                onUnits={setUnits}
                onLogout={() => handleLogout(state.connection)}
              />
            </div>
          )}
          <TabBar
            current={tab}
            alerts={'release' in update ? { settings: 'update available' } : undefined}
            onSelect={selectTab}
          />
        </div>
      )
  }
}
