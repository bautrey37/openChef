import { act, renderHook, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { recognition, stubSpeech } from '../test/speech'
import { useDictation } from './useDictation'

function useField(initial: string, maxLength = 2000) {
  const [value, setValue] = useState(initial)
  return { value, dictation: useDictation(value, setValue, maxLength) }
}

async function startDictation(initial = '', maxLength?: number) {
  const hook = renderHook(() => useField(initial, maxLength))
  await act(async () => hook.result.current.dictation.toggle())
  return hook.result
}

describe('useDictation in a browser', () => {
  it('is unsupported without speech recognition', () => {
    const { result } = renderHook(() => useField(''))
    expect(result.current.dictation.supported).toBe(false)
  })

  describe('with speech recognition', () => {
    beforeEach(stubSpeech)

    it('adds what it hears after the text already there', async () => {
      const result = await startDictation('bought')
      expect(result.current.dictation.listening).toBe(true)
      expect(recognition()).toMatchObject({ continuous: true, interimResults: true, lang: navigator.language })

      recognition().hear('eggs', ' and milk ')
      expect(result.current.value).toBe('bought eggs and milk')

      act(() => result.current.dictation.toggle())
      await waitFor(() => expect(result.current.dictation.listening).toBe(false))
      expect(result.current.dictation.problem).toBeNull()
    })

    it('ignores what it hears after a cancel', async () => {
      const result = await startDictation()
      recognition().hear('eggs')

      act(() => result.current.dictation.cancel())
      recognition().hear('eggs and milk')

      expect(result.current.value).toBe('eggs')
    })

    it('stops at the length limit of the box', async () => {
      const result = await startDictation('bought', 11)
      recognition().hear('eggs and milk')

      expect(result.current.value).toBe('bought eggs')
    })

    it('says when the microphone is blocked', async () => {
      const result = await startDictation()
      recognition().fail('not-allowed')

      expect(result.current.dictation.listening).toBe(false)
      expect(result.current.dictation.problem).toMatch(/Microphone access is off/)
    })

    it('stays quiet when nothing was said', async () => {
      const result = await startDictation()
      recognition().fail('no-speech')

      expect(result.current.dictation.problem).toBeNull()
    })
  })
})
