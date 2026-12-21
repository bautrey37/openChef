import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { json } from './test/fakeServer'

type Listener = (event: { fraction: number }) => void

const plugin = vi.hoisted(() => {
  const listeners = new Map<string, Listener>()
  return {
    listeners,
    install: vi.fn(),
    addListener: vi.fn(async (name: string, listener: Listener) => {
      listeners.set(name, listener)
      return { remove: async () => void listeners.delete(name) }
    }),
  }
})

const info = vi.hoisted(() => ({ id: 'io.github.bautrey37.openchef', version: '0.1.4' }))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true },
  registerPlugin: () => plugin,
}))
vi.mock('@capacitor/app', () => ({ App: { getInfo: async () => info } }))

const SHA = 'a'.repeat(64)
const URL_0_1_5 = 'https://github.com/bautrey37/openChef/releases/download/v0.1.5/openchef-0.1.5.apk'

const release = (version: string, digest: string | null = `sha256:${SHA}`) => ({
  tag_name: `v${version}`,
  assets: [
    {
      name: `openchef-${version}.apk`,
      browser_download_url: `https://github.com/bautrey37/openChef/releases/download/v${version}/openchef-${version}.apk`,
      digest,
    },
  ],
})

function stubGitHub(...answers: (() => Response | Promise<Response>)[]) {
  const fetch = vi.fn(async () => (answers.length > 1 ? answers.shift()! : answers[0])())
  vi.stubGlobal('fetch', fetch)
  return fetch
}

async function renderAbout() {
  const { AboutScreen } = await import('./screens/AboutScreen')
  render(<AboutScreen onBack={() => undefined} />)
}

beforeEach(() => {
  vi.resetModules()
  plugin.install.mockReset()
  plugin.listeners.clear()
  info.id = 'io.github.bautrey37.openchef'
})

describe('parseRelease', () => {
  it('takes the APK and its SHA-256 from the release', async () => {
    const { parseRelease } = await import('./update')
    expect(parseRelease(release('0.1.5'))).toEqual({ version: '0.1.5', url: URL_0_1_5, sha256: SHA })
  })

  it('skips a release without a checksum', async () => {
    const { parseRelease } = await import('./update')
    expect(parseRelease(release('0.1.5', null))).toBeNull()
  })
})

it('compares versions by number', async () => {
  const { isNewer } = await import('./update')
  expect(isNewer('0.1.10', '0.1.9')).toBe(true)
  expect(isNewer('0.2.0', '0.1.9')).toBe(true)
  expect(isNewer('0.1.4', '0.1.4')).toBe(false)
  expect(isNewer('0.1.3', '0.1.4')).toBe(false)
})

describe('About & updates', () => {
  it('downloads the update and hands it to the installer', async () => {
    stubGitHub(() => json(release('0.1.5')))
    let finish = () => undefined as void
    plugin.install.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)))
    const user = userEvent.setup()
    await renderAbout()

    expect(await screen.findByRole('heading', { name: 'openChef 0.1.5 is out' })).toBeInTheDocument()
    expect(screen.getByText('You have 0.1.4')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Update' }))

    expect(plugin.install).toHaveBeenCalledWith({ url: URL_0_1_5, sha256: SHA })
    act(() => plugin.listeners.get('progress')?.({ fraction: 0.4 }))
    expect(screen.getByRole('button', { name: 'Downloading, 40%' })).toBeDisabled()

    await act(async () => finish())
    expect(screen.getByRole('button', { name: 'Update' })).toBeEnabled()
  })

  it("says when the download didn't match its checksum", async () => {
    stubGitHub(() => json(release('0.1.5')))
    plugin.install.mockRejectedValue(Object.assign(new Error('mismatch'), { code: 'MISMATCH' }))
    const user = userEvent.setup()
    await renderAbout()

    await user.click(await screen.findByRole('button', { name: 'Update' }))

    expect(await screen.findByText("The download didn't match its checksum. Try again.")).toBeInTheDocument()
  })

  it('says when the app is up to date', async () => {
    stubGitHub(() => json(release('0.1.4')))
    await renderAbout()

    expect(await screen.findByText('Up to date')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'openChef 0.1.4' })).toBeInTheDocument()
  })

  it('checks again after GitHub could not be reached', async () => {
    stubGitHub(
      () => Promise.reject(new TypeError('offline')),
      () => json(release('0.1.4')),
    )
    const user = userEvent.setup()
    await renderAbout()

    await user.click(await screen.findByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Up to date')).toBeInTheDocument()
  })

  it('never checks from a test build', async () => {
    info.id = 'io.github.bautrey37.openchef.debug'
    const fetch = stubGitHub(() => json(release('0.1.5')))
    await renderAbout()

    expect(await screen.findByText("Test builds don't check for updates")).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('marks the Settings row when an update is out', async () => {
    stubGitHub(() => json(release('0.1.5')))
    const { AboutRow } = await import('./screens/AboutScreen')
    const { checkForUpdate } = await import('./update')
    render(<AboutRow onOpen={() => undefined} />)

    await act(() => checkForUpdate())

    expect(screen.getByRole('button', { name: /About & updates/ })).toHaveTextContent('0.1.5 is out')
  })
})
