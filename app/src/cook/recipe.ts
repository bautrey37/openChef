import type { Amount, Recipe } from '../api'

export type Units = 'metric' | 'us'

export type Row = { key: string; amount: string; name: string }
export type GroupRows = { key: string; name: string; items: Row[] }
export type StepRow = { key: string; title: string; text: string; timer: number; uses: string[] }
export type NoteRow = { key: string; label: string; text: string }

export type Display = {
  title: string
  description: string
  groups: GroupRows[]
  steps: StepRow[]
  notes: NoteRow[]
}

const MEASURES = new Set(['g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'cup', 'cups', 'oz', 'fl oz', 'lb'])

const FRACTIONS: [number, string][] = [
  [0, ''],
  [0.25, '¼'],
  [0.33, '⅓'],
  [0.5, '½'],
  [0.67, '⅔'],
  [0.75, '¾'],
  [1, ''],
]

export function fraction(value: number): string {
  const whole = Math.floor(value)
  const rest = value - whole
  let best = FRACTIONS[0]
  for (const mark of FRACTIONS) {
    if (Math.abs(rest - mark[0]) < Math.abs(rest - best[0])) best = mark
  }
  if (Math.abs(rest - best[0]) > 0.13) return String(Math.round(value * 10) / 10)
  const w = best[0] === 1 ? whole + 1 : whole
  if (!best[1]) return String(w)
  return w === 0 ? best[1] : `${w}${best[1]}`
}

function metricWeight(value: number, small: string, large: string) {
  if (value >= 1000) return `${Math.round(value / 100) / 10} ${large}`
  const step = value < 20 ? 1 : value < 100 ? 5 : 10
  return `${Math.max(step, Math.round(value / step) * step)} ${small}`
}

export function formatAmount({ quantity, unit }: Amount, scale: number): string {
  if (quantity === null) return unit || 'to taste'
  const value = quantity * scale
  if (unit === 'g' || unit === 'kg') return metricWeight(unit === 'kg' ? value * 1000 : value, 'g', 'kg')
  if (unit === 'ml' || unit === 'l') return metricWeight(unit === 'l' ? value * 1000 : value, 'ml', 'l')
  if (!MEASURES.has(unit) && Number.isInteger(quantity)) {
    const count = Math.max(1, Math.round(value))
    return unit ? `${count} ${unitFor(unit, count)}` : String(count)
  }
  const shown = fraction(value)
  return unit ? `${shown} ${unitFor(unit, value)}` : shown
}

const PLURALS: Record<string, string> = {
  bunch: 'bunches',
  can: 'cans',
  clove: 'cloves',
  cup: 'cups',
  handful: 'handfuls',
  head: 'heads',
  leaf: 'leaves',
  piece: 'pieces',
  pinch: 'pinches',
  slice: 'slices',
  sprig: 'sprigs',
  stalk: 'stalks',
  tin: 'tins',
}
const SINGULARS = Object.fromEntries(Object.entries(PLURALS).map(([one, many]) => [many, one]))

function unitFor(unit: string, value: number) {
  const one = SINGULARS[unit] ?? unit
  return value > 1 ? (PLURALS[one] ?? unit) : one
}

export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (!h) return `${m} min`
  return m ? `${h} h ${m} min` : `${h} h`
}

export function display(recipe: Recipe, servings: number, units: Units): Display {
  const scale = servings / recipe.servings
  return {
    title: recipe.title,
    description: recipe.description,
    groups: recipe.groups.map((group) => ({
      key: group.key,
      name: group.name,
      items: group.items.map((item) => ({
        key: item.key,
        amount: formatAmount(units === 'metric' ? item.metric : item.us, scale),
        name: item.name,
      })),
    })),
    steps: recipe.steps.map((step) => ({
      key: step.key,
      title: step.title,
      text: step.text,
      timer: step.timer_minutes ?? 0,
      uses: step.uses,
    })),
    notes: recipe.notes.map(({ key, label, text }) => ({ key, label, text })),
  }
}

export type Status = 'same' | 'changed' | 'new' | 'removed'
export type Diffed<T> = T & { status: Status; prev: T | null }

export function diffByKey<T extends { key: string }>(
  now: T[],
  prev: T[] | null,
  fields: (keyof T)[],
): Diffed<T>[] {
  if (!prev) return now.map((item) => ({ ...item, status: 'same', prev: null }))
  const prevByKey = new Map(prev.map((item) => [item.key, item]))
  const nowKeys = new Set(now.map((item) => item.key))
  const out: Diffed<T>[] = now.map((item) => {
    const before = prevByKey.get(item.key)
    const status: Status = !before
      ? 'new'
      : fields.some((field) => before[field] !== item[field])
        ? 'changed'
        : 'same'
    return { ...item, status, prev: before ?? null }
  })
  prev.forEach((item, index) => {
    if (nowKeys.has(item.key)) return
    let at = 0
    for (let j = index - 1; j >= 0; j--) {
      const found = out.findIndex((o) => o.key === prev[j].key)
      if (found !== -1) {
        at = found + 1
        break
      }
    }
    out.splice(at, 0, { ...item, status: 'removed', prev: null })
  })
  return out
}

export function diffGroups(now: Display, before: Display | null) {
  return now.groups.map((group) => {
    const prev = before ? (before.groups.find((g) => g.key === group.key)?.items ?? []) : null
    return { ...group, items: diffByKey(group.items, prev, ['amount', 'name']) }
  })
}

export const STEP_FIELDS: (keyof StepRow)[] = ['title', 'text', 'timer']
export const NOTE_FIELDS: (keyof NoteRow)[] = ['label', 'text']

export function countChanges(now: Display, before: Display): number {
  const changed = (item: { status: Status }) => item.status !== 'same'
  let count = 0
  for (const group of diffGroups(now, before)) count += group.items.filter(changed).length
  count += diffByKey(now.steps, before.steps, STEP_FIELDS).filter(changed).length
  count += diffByKey(now.notes, before.notes, NOTE_FIELDS).filter(changed).length
  if (now.title !== before.title) count += 1
  return count
}

export type Seg =
  | { kind: 'same'; text: string }
  | { kind: 'edit'; old: string; add: string }
  | { kind: 'rewrite'; text: string }

export function wordDiff(before: string | null, now: string): Seg[] {
  if (before === null || before === now) return [{ kind: 'same', text: now }]
  const a = before.split(/(\s+|[,.;:!?])/).filter((x) => x !== '')
  const b = now.split(/(\s+|[,.;:!?])/).filter((x) => x !== '')
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }

  type Raw = { kind: 'same'; text: string } | { kind: 'edit'; old: string; add: string }
  const out: Raw[] = []
  const push = (kind: 'same' | 'del' | 'add', text: string) => {
    const last = out[out.length - 1]
    if (kind === 'same') {
      if (last?.kind === 'same') last.text += text
      else out.push({ kind: 'same', text })
      return
    }
    const edit = last?.kind === 'edit' ? last : { kind: 'edit' as const, old: '', add: '' }
    if (edit !== last) out.push(edit)
    if (kind === 'del') edit.old += text
    else edit.add += text
  }

  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      push('same', a[i])
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) push('del', a[i++])
    else push('add', b[j++])
  }
  while (i < a.length) push('del', a[i++])
  while (j < b.length) push('add', b[j++])

  const punctuation = (edit: { old: string; add: string }) => /^[\s,.;:!?]*$/.test(edit.old + edit.add)
  const join = (left: string, gap: string, right: string) => (left && right ? left + gap + right : left + right)
  for (let k = out.length - 2; k > 0; k--) {
    const [left, gap, right] = [out[k - 1], out[k], out[k + 1]]
    if (
      gap.kind === 'same' &&
      !gap.text.trim() &&
      left.kind === 'edit' &&
      right?.kind === 'edit' &&
      !punctuation(left) &&
      !punctuation(right)
    ) {
      out.splice(k - 1, 3, {
        kind: 'edit',
        old: join(left.old, gap.text, right.old),
        add: join(left.add, gap.text, right.add),
      })
      k = Math.min(k, out.length - 1)
    }
  }

  const kept = out.reduce((sum, x) => sum + (x.kind === 'same' ? x.text.trim().length : 0), 0)
  if (now.length > 30 && kept < now.length * 0.5) return [{ kind: 'rewrite', text: now }]

  const segs: Seg[] = []
  const same = (text: string) => {
    const last = segs[segs.length - 1]
    if (last?.kind === 'same') last.text += /\s$/.test(last.text) ? text.replace(/^\s+/, '') : text
    else segs.push({ kind: 'same', text })
  }
  for (const x of out) {
    if (x.kind === 'same') {
      same(x.text)
      continue
    }
    const old = x.old.trim()
    const add = x.add.trim()
    if (/^\s/.test(x.old) || /^\s/.test(x.add)) same(' ')
    if (old || add) segs.push({ kind: 'edit', old, add })
    if (/\s$/.test(x.old) || /\s$/.test(x.add)) same(' ')
  }
  return segs
}

export function pantryUseUp(pantry: string): string[] {
  const lines = pantry.split('\n')
  const start = lines.findIndex((line) => /^\s*use up\b/i.test(line))
  if (start === -1) return []
  const items: string[] = []
  const first = lines[start].replace(/^\s*use up\b\s*(\([^)]*\))?\s*:?/i, '')
  for (const line of [first, ...lines.slice(start + 1)]) {
    if (/^\s*(staples|swaps)\b/i.test(line)) break
    items.push(...line.split(',').map((item) => item.trim()).filter(Boolean))
  }
  return items
}
