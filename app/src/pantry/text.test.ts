import { describe, expect, it } from 'vitest'
import { pantryEdits, pantryParts } from './text'

describe('pantryParts', () => {
  it('reads each part of the pantry', () => {
    const pantry =
      'Staples\nrice, oats\n\nUse up\nsweet potatoes, half a lemon\nspinach\n\nSwaps\nhoney for sugar, not in baking'
    expect(pantryParts(pantry)).toEqual({
      other: [],
      staples: ['rice', 'oats'],
      useUp: ['sweet potatoes', 'half a lemon', 'spinach'],
      swaps: ['honey for sugar, not in baking'],
    })
  })

  it('reads items written on the heading line', () => {
    expect(pantryParts('Staples: rice\nUse up: spinach, kale').useUp).toEqual(['spinach', 'kale'])
    expect(pantryParts('Use up (cook these first)\nspinach').useUp).toEqual(['spinach'])
  })

  it('keeps text without a heading apart', () => {
    expect(pantryParts('rice, oats')).toEqual({ other: ['rice', 'oats'], staples: [], useUp: [], swaps: [] })
  })
})

describe('pantryEdits', () => {
  const before = 'Staples\nrice, oats\n\nUse up\nspinach, half a lemon\n\nSwaps\nhoney for sugar, not in baking'

  it('lists what each part gains and loses', () => {
    const after = 'Staples\nrice, oats, olive oil\n\nUse up\nspinach, chicken\n\nSwaps\nhoney for sugar, not in baking'
    expect(pantryEdits(before, after)).toEqual({
      changes: [
        { part: 'staples', added: ['olive oil'], removed: [] },
        { part: 'useUp', added: ['chicken'], removed: ['half a lemon'] },
      ],
      restyled: false,
    })
  })

  it('shows a moved item in both parts', () => {
    const after = 'Staples\nrice, oats, spinach\n\nUse up\nhalf a lemon\n\nSwaps\nhoney for sugar, not in baking'
    expect(pantryEdits(before, after).changes).toEqual([
      { part: 'staples', added: ['spinach'], removed: [] },
      { part: 'useUp', added: [], removed: ['spinach'] },
    ])
  })

  it('shows a changed heading note', () => {
    expect(pantryEdits('Use up (by Friday)\nspinach', 'Use up (by Sunday):\nspinach')).toEqual({
      changes: [{ part: 'headings', added: ['Use up (by Sunday)'], removed: ['Use up (by Friday)'] }],
      restyled: false,
    })
  })

  it('counts case, spacing, line breaks and order as restyling only', () => {
    const after = 'Staples\nRice,  oats\n\n\nUse up: spinach,\nhalf  a lemon\nSwaps\nhoney for sugar, not in baking\n'
    expect(pantryEdits(before, after)).toEqual({ changes: [], restyled: true })
    expect(pantryEdits('Use up\nspinach, kale', 'Use up\nkale, spinach, eggs')).toEqual({
      changes: [{ part: 'useUp', added: ['eggs'], removed: [] }],
      restyled: true,
    })
  })

  it('finds nothing in the same text', () => {
    expect(pantryEdits(before, before)).toEqual({ changes: [], restyled: false })
  })

  it('counts a repeated item', () => {
    expect(pantryEdits('Use up\neggs, eggs', 'Use up\neggs').changes).toEqual([
      { part: 'useUp', added: [], removed: ['eggs'] },
    ])
  })
})
