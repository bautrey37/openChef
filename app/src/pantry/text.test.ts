import { describe, expect, it } from 'vitest'
import { pantryParts } from './text'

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
