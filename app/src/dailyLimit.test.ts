import { expect, it } from 'vitest'
import { dailyLimitMessage } from './dailyLimit'

it('gives the local time of the next UTC midnight', () => {
  const midnight = new Date('2026-12-26T00:00:00Z')
  const time = midnight.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

  expect(dailyLimitMessage(Date.parse('2026-12-25T23:59:59Z'))).toContain(`after ${time}.`)
})
