import { describe, expect, it } from 'vitest'
import { countChanges, diffByKey, diffGroups, display, formatAmount, wordDiff } from './recipe'
import { casserole } from '../test/recipes'

describe('formatAmount', () => {
  it('scales metric amounts and rounds them to a sensible step', () => {
    expect(formatAmount({ quantity: 100, unit: 'g' }, 1.5)).toBe('150 g')
    expect(formatAmount({ quantity: 75, unit: 'g' }, 0.6)).toBe('45 g')
    expect(formatAmount({ quantity: 1.2, unit: 'kg' }, 1)).toBe('1.2 kg')
    expect(formatAmount({ quantity: 800, unit: 'ml' }, 1.5)).toBe('1.2 l')
  })

  it('uses fractions for spoons and cups', () => {
    expect(formatAmount({ quantity: 0.5, unit: 'tsp' }, 1)).toBe('½ tsp')
    expect(formatAmount({ quantity: 0.75, unit: 'cup' }, 2)).toBe('1½ cups')
    expect(formatAmount({ quantity: 1, unit: 'tbsp' }, 0.33)).toBe('⅓ tbsp')
  })

  it('keeps counted items whole', () => {
    expect(formatAmount({ quantity: 2, unit: '' }, 0.6)).toBe('1')
    expect(formatAmount({ quantity: 5, unit: 'medium' }, 1.5)).toBe('8 medium')
  })

  it('matches the unit to the amount', () => {
    expect(formatAmount({ quantity: 2, unit: 'clove' }, 1)).toBe('2 cloves')
    expect(formatAmount({ quantity: 2, unit: 'cloves' }, 0.5)).toBe('1 clove')
    expect(formatAmount({ quantity: 1, unit: 'bunch' }, 2)).toBe('2 bunches')
    expect(formatAmount({ quantity: 0.5, unit: 'cans' }, 1)).toBe('½ can')
  })

  it('says to taste when there is no quantity', () => {
    expect(formatAmount({ quantity: null, unit: '' }, 2)).toBe('to taste')
  })
})

describe('wordDiff', () => {
  it('marks only the words that changed', () => {
    expect(wordDiff('Fold in the pecans.', 'Fold in the oats.')).toEqual([
      { kind: 'same', text: 'Fold in the ' },
      { kind: 'edit', old: 'pecans', add: 'oats' },
      { kind: 'same', text: '.' },
    ])
  })

  it('keeps the spaces around a change and leaves punctuation out of it', () => {
    const before = 'Finished with a golden parmesan top. Hands-off and all in one dish.'
    const now = 'Finished with a golden, crunchy breadcrumb top. Hands-off, dairy-free and all in one dish.'
    expect(wordDiff(before, now)).toEqual([
      { kind: 'same', text: 'Finished with a golden' },
      { kind: 'edit', old: '', add: ',' },
      { kind: 'same', text: ' ' },
      { kind: 'edit', old: 'parmesan', add: 'crunchy breadcrumb' },
      { kind: 'same', text: ' top. Hands-off' },
      { kind: 'edit', old: '', add: ',' },
      { kind: 'same', text: ' ' },
      { kind: 'edit', old: '', add: 'dairy-free' },
      { kind: 'same', text: ' and all in one dish.' },
    ])
  })

  it('keeps a replaced phrase together instead of alternating words', () => {
    expect(wordDiff('Cool and peel', 'Heat the oven')).toEqual([
      { kind: 'edit', old: 'Cool and peel', add: 'Heat the oven' },
    ])
  })

  it('marks a long rewrite as one new passage', () => {
    const now = 'Peel them and cut into cubes, then boil until tender.'
    expect(wordDiff('Prick the potatoes with a fork and roast them whole.', now)).toEqual([
      { kind: 'rewrite', text: now },
    ])
  })
})

describe('diffByKey', () => {
  it('finds new, changed and removed rows and keeps removed rows in place', () => {
    const before = [
      { key: 'a', name: 'pecans' },
      { key: 'b', name: 'sugar' },
    ]
    const now = [
      { key: 'c', name: 'oats' },
      { key: 'b', name: 'less sugar' },
    ]
    expect(diffByKey(now, before, ['name']).map((row) => [row.key, row.status])).toEqual([
      ['a', 'removed'],
      ['c', 'new'],
      ['b', 'changed'],
    ])
  })
})

describe('diffGroups', () => {
  it('keeps a removed group in place with its rows struck out', () => {
    const now = casserole()
    now.groups = now.groups.slice(1)

    const groups = diffGroups(display(now, 10, 'metric'), display(casserole(), 10, 'metric'))
    expect(groups.map((group) => [group.key, group.items.map((row) => row.status)])).toEqual([
      ['filling', ['removed', 'removed']],
      ['topping', ['same']],
    ])
  })
})

describe('countChanges', () => {
  it('counts each changed row, step, note and the title', () => {
    const before = casserole()
    const now = casserole()
    now.title = 'Sweet potato casserole with oat topping'
    now.groups[1].items[0] = {
      key: 'oats',
      name: 'rolled oats',
      metric: { quantity: 70, unit: 'g' },
      us: { quantity: 0.75, unit: 'cup' },
    }
    now.steps[1].text = 'Fold in the oats.'

    expect(countChanges(display(now, 10, 'metric'), display(before, 10, 'metric'))).toBe(4)
  })

  it('counts every row of a removed group', () => {
    const now = casserole()
    now.groups = now.groups.slice(1)
    expect(countChanges(display(now, 10, 'metric'), display(casserole(), 10, 'metric'))).toBe(2)
  })

  it('is not fooled by scaling, since both sides use the same servings', () => {
    const recipe = casserole()
    expect(countChanges(display(recipe, 6, 'us'), display(casserole(), 6, 'us'))).toBe(0)
  })
})
