import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useEffect, useLayoutEffect, useRef } from 'react'

const handlers: { current: () => void }[] = []

export function useBack(active: boolean, onBack: () => void) {
  const handler = useRef(onBack)
  useLayoutEffect(() => {
    handler.current = onBack
  })
  useEffect(() => {
    if (!active) return
    handlers.push(handler)
    return () => {
      handlers.splice(handlers.indexOf(handler), 1)
    }
  }, [active])
}

export function goBack() {
  const top = handlers.at(-1)
  top?.current()
  return top !== undefined
}

export function listenForBack() {
  if (!Capacitor.isNativePlatform()) return
  App.addListener('backButton', () => {
    if (!goBack()) App.minimizeApp()
  })
}
