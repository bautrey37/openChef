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
