import { act, renderHook } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useDictation } from './useDictation'

type Listener = (event: Record<string, unknown>) => void

const plugin = vi.hoisted(() => {
  const listeners = new Map<string, Listener>()
  return {
    listeners,
    available: vi.fn(),
    checkPermissions: vi.fn(),
    requestPermissions: vi.fn(),
    removeAllListeners: vi.fn(async () => listeners.clear()),
    addListener: vi.fn(async (name: string, listener: Listener) => {
      listeners.set(name, listener)
      return { remove: async () => undefined }
    }),
    start: vi.fn(),
    stop: vi.fn(),
  }
})

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }))
vi.mock('@capgo/capacitor-speech-recognition', () => ({ SpeechRecognition: plugin }))

function emit(name: string, event: Record<string, unknown>) {
  act(() => plugin.listeners.get(name)?.(event))
}

function useField() {
  const [value, setValue] = useState('')
  return { value, dictation: useDictation(value, setValue, 2000) }
}

async function startDictation() {
  const { result } = renderHook(useField)
  await act(async () => result.current.dictation.toggle())
  return result
}

describe('useDictation in the phone app', () => {
  beforeEach(() => {
    act(() => plugin.listeners.get('listeningState')?.({ state: 'stopped' }))
    plugin.listeners.clear()
    plugin.available.mockResolvedValue({ available: true })
    plugin.checkPermissions.mockResolvedValue({ speechRecognition: 'granted' })
    plugin.requestPermissions.mockResolvedValue({ speechRecognition: 'granted' })
    plugin.start.mockReset().mockResolvedValue({})
    plugin.stop.mockReset().mockResolvedValue(undefined)
  })

  it('keeps listening through pauses and joins what it heard', async () => {
    const result = await startDictation()
    expect(plugin.start).toHaveBeenCalledWith({ partialResults: true, popup: false, keepListeningMs: 60_000 })
    expect(result.current.dictation.listening).toBe(true)

    emit('partialResults', { matches: ['eggs and'] })
    expect(result.current.value).toBe('eggs and')
    emit('partialResults', { accumulated: 'eggs and milk' })
    emit('partialResults', { matches: ['used the spinach'] })
    expect(result.current.value).toBe('eggs and milk used the spinach')

    act(() => result.current.dictation.toggle())
    expect(plugin.stop).toHaveBeenCalled()
    emit('listeningState', { state: 'stopped', reason: 'userStop' })
    expect(result.current.dictation.listening).toBe(false)
    expect(result.current.dictation.problem).toBeNull()
  })

  it('ends the other box when a second one starts listening', async () => {
    const first = await startDictation()
    const second = await startDictation()

    expect(plugin.stop.mock.invocationCallOrder[0]).toBeLessThan(plugin.start.mock.invocationCallOrder[1])
    expect(first.current.dictation.listening).toBe(false)
    expect(second.current.dictation.listening).toBe(true)
    emit('partialResults', { matches: ['eggs'] })
    expect(first.current.value).toBe('')
    expect(second.current.value).toBe('eggs')
  })

  it('asks for the microphone and says when it is refused', async () => {
    plugin.checkPermissions.mockResolvedValue({ speechRecognition: 'prompt' })
    plugin.requestPermissions.mockResolvedValue({ speechRecognition: 'denied' })

    const result = await startDictation()

    expect(plugin.start).not.toHaveBeenCalled()
    expect(result.current.dictation.listening).toBe(false)
    expect(result.current.dictation.problem).toMatch(/Microphone access is off/)
  })

  it('says when recognition fails', async () => {
    const result = await startDictation()

    emit('error', { code: 'network', message: 'Network error', sessionId: 1 })
    emit('listeningState', { state: 'stopped', reason: 'error' })

    expect(result.current.dictation.listening).toBe(false)
    expect(result.current.dictation.problem).toMatch(/Couldn't dictate that/)
  })

  it('stays quiet when nothing was said', async () => {
    const result = await startDictation()

    emit('error', { code: 'NO_MATCH', message: 'No match', sessionId: 1 })
    emit('error', { code: 'SPEECH_TIMEOUT', message: 'No speech input', sessionId: 1 })
    emit('listeningState', { state: 'stopped', reason: 'error' })

    expect(result.current.dictation.listening).toBe(false)
    expect(result.current.dictation.problem).toBeNull()
  })

  it('starts cleanly after the recognizer failed to start', async () => {
    plugin.start.mockRejectedValueOnce(new Error('Recognizer busy'))
    const result = await startDictation()
    expect(result.current.dictation.problem).toMatch(/Couldn't dictate that/)
    expect(plugin.listeners.size).toBe(0)

    await act(async () => result.current.dictation.toggle())

    expect(plugin.stop).not.toHaveBeenCalled()
    expect(result.current.dictation.listening).toBe(true)
  })

  it('stops the microphone when the box goes away during the permission prompt', async () => {
    let grant: (permission: { speechRecognition: string }) => void = () => {}
    plugin.checkPermissions.mockResolvedValue({ speechRecognition: 'prompt' })
    plugin.requestPermissions.mockReturnValue(new Promise((resolve) => (grant = resolve)))
    const { result, unmount } = renderHook(useField)
    let starting: unknown
    act(() => {
      starting = result.current.dictation.toggle()
    })

    unmount()
    await act(async () => {
      grant({ speechRecognition: 'granted' })
      await starting
    })

    expect(plugin.stop.mock.invocationCallOrder.at(-1)).toBeGreaterThan(plugin.start.mock.invocationCallOrder[0])
  })

  it('says when the phone has no speech recognition', async () => {
    plugin.available.mockResolvedValue({ available: false })

    const result = await startDictation()

    expect(plugin.start).not.toHaveBeenCalled()
    expect(result.current.dictation.problem).toMatch(/Couldn't dictate that/)
  })
})
