import { App } from '@capacitor/app'
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { useSyncExternalStore } from 'react'

export const REPO = 'https://github.com/bautrey37/openChef'
const LATEST = 'https://api.github.com/repos/bautrey37/openChef/releases/latest'
const RELEASE_ID = 'io.github.bautrey37.openchef'

export type Release = { version: string; url: string; sha256: string }

export type UpdateState =
  | { status: 'browser' }
  | { status: 'starting' }
  | { status: 'test'; version: string }
  | { status: 'checking'; version: string }
  | { status: 'current'; version: string }
  | { status: 'failed'; version: string }
  | { status: 'available'; version: string; release: Release; error?: string }
  | { status: 'downloading'; version: string; release: Release; progress: number }

type UpdaterPlugin = {
  install(options: { url: string; sha256: string }): Promise<void>
  addListener(
    event: 'progress',
    listener: (event: { fraction: number }) => void,
  ): Promise<PluginListenerHandle>
}

const Updater = registerPlugin<UpdaterPlugin>('Updater')

let state: UpdateState = Capacitor.isNativePlatform() ? { status: 'starting' } : { status: 'browser' }
const listeners = new Set<() => void>()

function set(next: UpdateState) {
  state = next
  for (const listener of listeners) listener()
}

function current() {
  return state
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export function useUpdate() {
  return useSyncExternalStore(subscribe, () => state)
}

function parts(version: string) {
  return version.split('.').map(Number)
}

export function isNewer(candidate: string, installed: string) {
  const a = parts(candidate)
  const b = parts(installed)
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0)
    if (diff !== 0) return diff > 0
  }
  return false
}

type GitHubRelease = {
  tag_name?: string
  assets?: { name?: string; browser_download_url?: string; digest?: string | null }[]
}

export function parseRelease(body: GitHubRelease): Release | null {
  const version = body.tag_name?.replace(/^v/, '')
  if (!version || !/^\d+\.\d+\.\d+$/.test(version)) return null
  const asset = body.assets?.find((item) => item.name === `openchef-${version}.apk`)
  const sha256 = asset?.digest?.match(/^sha256:([0-9a-f]{64})$/)?.[1]
  if (!asset?.browser_download_url || !sha256) return null
  return { version, url: asset.browser_download_url, sha256 }
}

let installed: Promise<{ id: string; version: string }> | null = null
let pending: Promise<void> | null = null

export function checkForUpdate() {
  pending ??= check().finally(() => {
    pending = null
  })
  return pending
}

async function check() {
  if (state.status === 'browser' || state.status === 'test' || state.status === 'downloading') return
  installed ??= App.getInfo()
  const { id, version } = await installed
  if (id !== RELEASE_ID) return set({ status: 'test', version })
  if (state.status !== 'available' && state.status !== 'current') set({ status: 'checking', version })

  try {
    const response = await fetch(LATEST, { headers: { Accept: 'application/vnd.github+json' } })
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`)
    const release = parseRelease(await response.json())
    if (current().status === 'downloading') return
    set(
      release && isNewer(release.version, version)
        ? { status: 'available', version, release }
        : { status: 'current', version },
    )
  } catch {
    if (current().status === 'checking') set({ status: 'failed', version })
  }
}

const MISMATCH = "The download didn't match its checksum. Try again."
const FAILED = 'The download failed. Try again.'

export async function installUpdate() {
  if (state.status !== 'available') return
  const { version, release } = state
  set({ status: 'downloading', version, release, progress: 0 })
  const progress = await Updater.addListener('progress', ({ fraction }) => {
    if (state.status === 'downloading') set({ ...state, progress: fraction })
  })
  try {
    await Updater.install({ url: release.url, sha256: release.sha256 })
    set({ status: 'available', version, release })
  } catch (error) {
    const code = (error as { code?: string }).code
    set({ status: 'available', version, release, error: code === 'MISMATCH' ? MISMATCH : FAILED })
  } finally {
    await progress.remove()
  }
}
