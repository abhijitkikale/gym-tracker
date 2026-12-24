import { toDateKey } from './dateKey'

/** Which days of a week (0 = first training day) a plan trains on, spread out so rest days fall between. */
const OFFSETS: Record<number, number[]> = {
  1: [0],
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 3, 4],
  6: [0, 1, 2, 3, 4, 5],
  7: [0, 1, 2, 3, 4, 5, 6],
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, n: number): string {
  const d = parseKey(key)
  d.setDate(d.getDate() + n)
  return toDateKey(d)
}

/** Whole days from `a` to `b` (negative when b is earlier). */
export function daysBetween(a: string, b: string): number {
  const utc = (k: string) => {
    const [y, m, d] = k.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((utc(b) - utc(a)) / 86_400_000)
}

/** Calendar date of training day `dayNo` (1-based) in `week` (1-based) when the plan starts on `start`. */
export function plannedDate(start: string, week: number, dayNo: number, perWeek: number): string {
  const offs = OFFSETS[Math.min(7, Math.max(1, perWeek))]
  return addDays(start, (week - 1) * 7 + (offs[dayNo - 1] ?? dayNo - 1))
}

/** The first `count` dates, from `start` on, that fall on one of the training weekdays (0 = Sunday). */
export function trainingDates(start: string, weekdays: number[], count: number): string[] {
  const out: string[] = []
  if (!weekdays.some((w) => w >= 0 && w <= 6)) return out
  for (let d = start; out.length < count; d = addDays(d, 1)) if (weekdays.includes(parseKey(d).getDay())) out.push(d)
  return out
}
