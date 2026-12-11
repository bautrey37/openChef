import { act } from '@testing-library/react'
import { vi } from 'vitest'

type Results = { results: { transcript: string }[][] }

export class FakeRecognition {
  static last: FakeRecognition | null = null
  lang = ''
  continuous = false
  interimResults = false
  started = false
  onresult: ((event: Results) => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  onend: (() => void) | null = null

  constructor() {
    FakeRecognition.last = this
  }

  start() {
    this.started = true
  }

  stop() {
    this.end()
  }

  hear(...transcripts: string[]) {
    act(() => this.onresult?.({ results: transcripts.map((transcript) => [{ transcript }]) }))
  }

  fail(error: string) {
    act(() => {
      this.onerror?.({ error })
      this.end()
    })
  }

  private end() {
    this.started = false
    this.onend?.()
  }
}

export function stubSpeech() {
  FakeRecognition.last = null
  vi.stubGlobal('SpeechRecognition', FakeRecognition)
}

export function recognition() {
  if (!FakeRecognition.last) throw new Error('Dictation never started')
  return FakeRecognition.last
}
