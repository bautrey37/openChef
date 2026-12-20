import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { watchKeyboard } from './keyboard'

const root = document.documentElement
let viewport: EventTarget & { width: number; height: number }

function resize(height: number) {
  viewport.height = height
  viewport.dispatchEvent(new Event('resize'))
}

beforeEach(() => {
  viewport = Object.assign(new EventTarget(), { width: 390, height: 840 })
  vi.stubGlobal('visualViewport', viewport)
  watchKeyboard()
})

afterEach(() => {
  root.removeAttribute('data-keyboard')
  document.body.replaceChildren()
})

it('flags the keyboard while it covers a focused text box', () => {
  const input = document.body.appendChild(document.createElement('input'))
  input.focus()

  resize(528)
  expect(root).toHaveAttribute('data-keyboard')

  resize(840)
  expect(document.activeElement).toBe(input)
  expect(root).not.toHaveAttribute('data-keyboard')
})

it('ignores a shorter window with nothing to type in', () => {
  resize(420)
  expect(root).not.toHaveAttribute('data-keyboard')
})
