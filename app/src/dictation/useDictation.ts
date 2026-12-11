import { Capacitor } from '@capacitor/core'
import { SpeechRecognition } from '@capgo/capacitor-speech-recognition'
import { useEffect, useRef, useState } from 'react'

type DictationProblem = 'denied' | 'failed'

const PROBLEM_TEXT: Record<DictationProblem, string> = {
  denied: "Microphone access is off, so dictation can't start.",
  failed: "Couldn't dictate that. Try again.",
}

type Handlers = {
  onText: (text: string) => void
  onEnd: (problem: DictationProblem | null) => void
}
type Session = { stop: () => void }
type Engine = { start: (handlers: Handlers) => Promise<Session> }

type BrowserResults = ArrayLike<ArrayLike<{ transcript: string }>>
type BrowserRecognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: { results: BrowserResults }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type BrowserRecognitionClass = new () => BrowserRecognition

const KEEP_LISTENING_MS = 60_000
const SILENCE_CODES = new Set(['NO_MATCH', 'SPEECH_TIMEOUT'])

const joinWords = (...parts: (string | undefined)[]) =>
  parts
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ')

let endNativeSession: (() => void) | null = null

const nativeEngine: Engine = {
  async start({ onText, onEnd }) {
    if (!(await SpeechRecognition.available()).available) throw new Error('Speech recognition unavailable')
    let permission = (await SpeechRecognition.checkPermissions()).speechRecognition
    if (permission !== 'granted') permission = (await SpeechRecognition.requestPermissions()).speechRecognition
    if (permission !== 'granted') {
      onEnd('denied')
      return { stop: () => undefined }
    }

    const previous = endNativeSession
    if (previous) {
      await SpeechRecognition.stop().catch(() => undefined)
      previous()
    }
    await SpeechRecognition.removeAllListeners()
    let accumulated = ''
    let problem: DictationProblem | null = null
    let ended = false
    const end = () => {
      if (ended) return
      ended = true
      if (endNativeSession === end) endNativeSession = null
      onEnd(problem)
    }
    endNativeSession = end
    try {
      await SpeechRecognition.addListener('partialResults', (event) => {
        if (event.accumulated !== undefined) accumulated = event.accumulated
        onText(joinWords(accumulated, event.matches?.[0]))
      })
      await SpeechRecognition.addListener('error', ({ code }) => {
        if (!SILENCE_CODES.has(code)) problem = 'failed'
      })
      await SpeechRecognition.addListener('listeningState', (event) => {
        if ((event.state ?? event.status) === 'stopped') end()
      })
      await SpeechRecognition.start({ partialResults: true, popup: false, keepListeningMs: KEEP_LISTENING_MS })
    } catch (failure) {
      ended = true
      if (endNativeSession === end) endNativeSession = null
      await SpeechRecognition.removeAllListeners().catch(() => undefined)
      throw failure
    }
    return { stop: () => void SpeechRecognition.stop().catch(() => undefined) }
  },
}

function browserEngine(Recognition: BrowserRecognitionClass): Engine {
  return {
    async start({ onText, onEnd }) {
      const recognition = new Recognition()
      let problem: DictationProblem | null = null
      recognition.lang = navigator.language
      recognition.continuous = true
      recognition.interimResults = true
      recognition.onresult = ({ results }) =>
        onText(joinWords(...Array.from(results, (result) => result[0].transcript)))
      recognition.onerror = ({ error }) => {
        if (error === 'not-allowed' || error === 'service-not-allowed') problem = 'denied'
        else if (error !== 'no-speech' && error !== 'aborted') problem = 'failed'
      }
      recognition.onend = () => onEnd(problem)
      recognition.start()
      return { stop: () => recognition.stop() }
    },
  }
}

function pickEngine(): Engine | null {
  if (Capacitor.isNativePlatform()) return nativeEngine
  const scope = window as unknown as Record<string, BrowserRecognitionClass | undefined>
  const Recognition = scope.SpeechRecognition ?? scope.webkitSpeechRecognition
  return Recognition ? browserEngine(Recognition) : null
}

export function useDictation(value: string, setValue: (value: string) => void, maxLength: number) {
  const [engine] = useState(pickEngine)
  const [listening, setListening] = useState(false)
  const [problem, setProblem] = useState<DictationProblem | null>(null)
  const current = useRef<{ session: Session | null; muted: boolean; stopping: boolean } | null>(null)
  const write = useRef(setValue)
  useEffect(() => {
    write.current = setValue
  })

  useEffect(() => () => stop(false), [])

  function stop(keepResults: boolean) {
    const active = current.current
    if (!active) return
    active.muted = !keepResults
    active.stopping = true
    active.session?.stop()
  }

  async function start() {
    if (!engine) return
    const prefix = value.trim()
    const active = { session: null as Session | null, muted: false, stopping: false }
    current.current = active
    setProblem(null)
    setListening(true)
    const end = (ended: DictationProblem | null) => {
      if (current.current !== active) return
      current.current = null
      setListening(false)
      setProblem(ended)
    }
    try {
      active.session = await engine.start({
        onText: (text) => {
          if (!active.muted) write.current(joinWords(prefix, text).slice(0, maxLength))
        },
        onEnd: end,
      })
      if (active.stopping) active.session.stop()
    } catch {
      end('failed')
    }
  }

  return {
    supported: engine !== null,
    listening,
    problem: problem && PROBLEM_TEXT[problem],
    toggle: () => (current.current ? stop(true) : start()),
    cancel: () => stop(false),
  }
}
