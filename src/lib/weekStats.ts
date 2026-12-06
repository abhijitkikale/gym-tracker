import type { GymDb } from '../db/db'
import type { Routine, Session } from '../db/types'

const parse = (key: string): number => {
  const [y, m, d] = key.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
const fmt = (ms: number): string => new Date(ms).toISOString().slice(0, 10)

export const addDays = (key: string, n: number): string => fmt(parse(key) + n * 86_400_000)

/** Monday of the week containing the date. */
const weekStart = (key: string): string => {
  const dow = (new Date(parse(key)).getUTCDay() + 6) % 7 // Monday = 0
  return addDays(key, -dow)
}

/** Every date (YYYY-MM-DD) with a logged set or cardio entry. */
export async function trainedDates(db: GymDb, profileId: string): Promise<Set<string>> {
  const [sets, cardio] = await Promise.all([
    db.sets.where('profileId').equals(profileId).toArray(),
    db.cardio.where('profileId').equals(profileId).toArray(),
  ])
  return new Set([...sets, ...cardio].map((r) => r.date))
}

const LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export interface WeekDay {
  date: string
  label: string
  trained: boolean
  isToday: boolean
}

/** The seven days of the current week, Monday first. */
export function weekRow(dates: Set<string>, today: string): WeekDay[] {
  const start = weekStart(today)
  return LABELS.map((label, i) => {
    const date = addDays(start, i)
    return { date, label, trained: dates.has(date), isToday: date === today }
  })
}

const countIn = (dates: Set<string>, start: string): number => {
  let n = 0
  for (let i = 0; i < 7; i++) if (dates.has(addDays(start, i))) n++
  return n
}

/**
 * Consecutive weeks (Monday to Sunday) with at least `target` trained days. The current week
 * counts once it meets the target; until then it does not break the streak.
 */
export function weeksInARow(dates: Set<string>, today: string, target = 1): number {
  let start = weekStart(today)
  if (countIn(dates, start) < target) start = addDays(start, -7)
  let weeks = 0
  while (countIn(dates, start) >= target) {
    weeks++
    start = addDays(start, -7)
  }
  return weeks
}

/** The routine after the one used last (wrapping), or the first routine. */
export function nextRoutine(routines: Routine[], sessions: Session[]): Routine | undefined {
  if (!routines.length) return undefined
  const last = [...sessions].filter((s) => s.routineId).sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))[0]
  const idx = last ? routines.findIndex((r) => r.id === last.routineId) : -1
  return routines[(idx + 1) % routines.length]
}
