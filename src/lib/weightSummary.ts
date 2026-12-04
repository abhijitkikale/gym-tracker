export interface WeightRow {
  date: string
  value: number
}

export type WeightRange = 7 | 30 | 90

export interface WeightSummary {
  latest: { date: string; value: number; daysAgo: number } | null
  /** Change versus the previous reading (kg), or null. */
  deltaPrev: number | null
  /** Change versus the latest reading on or before 7 / 30 days before the latest one. */
  delta7: number | null
  delta30: number | null
  series: WeightRow[]
  min: number | null
  max: number | null
}

const parse = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const pad = (n: number): string => String(n).padStart(2, '0')
const key = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Calendar-day arithmetic on `YYYY-MM-DD` keys (local, DST safe). */
export function addDays(dateKey: string, n: number): string {
  const d = parse(dateKey)
  d.setDate(d.getDate() + n)
  return key(d)
}

function daysBetween(from: string, to: string): number {
  const a = parse(from)
  const b = parse(to)
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86_400_000)
}

/**
 * Summarises weight readings (any unit, input order irrelevant; one point per day, the last row
 * given for a day wins). Readings after `today` are ignored.
 */
export function summariseWeight(rows: WeightRow[], today: string, range: WeightRange): WeightSummary {
  const perDay = new Map<string, number>()
  for (const r of rows) if (r.date <= today) perDay.set(r.date, r.value)
  const all = [...perDay.entries()].map(([date, value]) => ({ date, value })).sort((a, b) => (a.date < b.date ? -1 : 1))
  if (all.length === 0) return { latest: null, deltaPrev: null, delta7: null, delta30: null, series: [], min: null, max: null }

  const last = all[all.length - 1]
  const before = (days: number): number | null => {
    const cutoff = addDays(last.date, -days)
    for (let i = all.length - 2; i >= 0; i--) if (all[i].date <= cutoff) return last.value - all[i].value
    return null
  }
  const from = addDays(today, -(range - 1))
  const series = all.filter((p) => p.date >= from)
  const vals = series.map((p) => p.value)
  return {
    latest: { date: last.date, value: last.value, daysAgo: daysBetween(last.date, today) },
    deltaPrev: all.length > 1 ? last.value - all[all.length - 2].value : null,
    delta7: before(7),
    delta30: before(30),
    series,
    min: vals.length ? Math.min(...vals) : null,
    max: vals.length ? Math.max(...vals) : null,
  }
}

export type DeltaTone = 'neutral' | 'good' | 'bad' | 'flat'

/** Colour class for a change: green toward the goal, red away, neutral when no goal. Under 0.05 is flat. */
export function deltaTone(delta: number, latest: number, goal: number | null): DeltaTone {
  if (Math.abs(delta) < 0.05) return 'flat'
  if (goal === null || latest === goal) return 'neutral'
  const wantDown = latest > goal
  return (delta < 0) === wantDown ? 'good' : 'bad'
}
