export type PantryPart = 'other' | 'staples' | 'useUp' | 'swaps'
export type PantryParts = Record<PantryPart, string[]>

const HEADING = /^\s*(staples|use up|swaps)\b\s*(\([^)]*\))?\s*:?/i
const PART_OF: Record<string, PantryPart> = { staples: 'staples', 'use up': 'useUp', swaps: 'swaps' }

function items(part: PantryPart, line: string) {
  const pieces = part === 'swaps' ? [line] : line.split(',')
  return pieces.map((item) => item.trim()).filter(Boolean)
}

export function pantryParts(text: string): PantryParts {
  const parts: PantryParts = { other: [], staples: [], useUp: [], swaps: [] }
  let part: PantryPart = 'other'
  for (const line of text.split('\n')) {
    const heading = HEADING.exec(line)
    if (heading) part = PART_OF[heading[1].toLowerCase()]
    parts[part].push(...items(part, heading ? line.slice(heading[0].length) : line))
  }
  return parts
}

export type PantryChange = { part: PantryPart | 'headings'; added: string[]; removed: string[] }
export type PantryEdits = { changes: PantryChange[]; restyled: boolean }

const CHANGE_ORDER = ['staples', 'useUp', 'swaps', 'other', 'headings'] as const

const itemKey = (item: string) => item.toLowerCase().replace(/\s+/g, ' ')

function headings(text: string) {
  return text.split('\n').flatMap((line) => {
    const heading = HEADING.exec(line)
    return heading ? [heading[0].trim().replace(/\s*:$/, '')] : []
  })
}

function match(items: string[], others: string[]) {
  const left = new Map<string, number>()
  for (const other of others) left.set(itemKey(other), (left.get(itemKey(other)) ?? 0) + 1)
  const kept: string[] = []
  const unmatched: string[] = []
  for (const item of items) {
    const count = left.get(itemKey(item)) ?? 0
    left.set(itemKey(item), count - 1)
    if (count > 0) kept.push(item)
    else unmatched.push(item)
  }
  return { kept, unmatched }
}

export function pantryEdits(before: string, after: string): PantryEdits {
  const old = { ...pantryParts(before), headings: headings(before) }
  const next = { ...pantryParts(after), headings: headings(after) }
  const changes: PantryChange[] = []
  let restyled = false
  for (const part of CHANGE_ORDER) {
    const removed = match(old[part], next[part])
    const added = match(next[part], old[part])
    if (added.unmatched.length > 0 || removed.unmatched.length > 0) {
      changes.push({ part, added: added.unmatched, removed: removed.unmatched })
    }
    if (removed.kept.join('\n') !== added.kept.join('\n')) restyled = true
  }
  return { changes, restyled: restyled || (changes.length === 0 && before !== after) }
}
