import { useEffect, useRef, useState } from 'react'

export function useAttempt() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const latest = useRef(0)

  useEffect(
    () => () => {
      latest.current += 1
    },
    [],
  )

  // An answer that arrives after the step was left, or after a newer attempt, is dropped.
  async function attempt<T>(
    work: () => Promise<T>,
    done: (result: T) => void,
    describe: (error: unknown) => string,
  ) {
    const id = ++latest.current
    setError(null)
    setBusy(true)
    try {
      const result = await work()
      if (id !== latest.current) return
      setBusy(false)
      done(result)
    } catch (caught) {
      if (id !== latest.current) return
      setBusy(false)
      setError(describe(caught))
    }
  }

  return { busy, error, setError, attempt }
}
