import type { LibraryExercise } from '../data/libraryTypes'
import type { CardioEntry, Exercise, MuscleGroup, SetEntry } from '../db/types'
import { estimate1RM, type OneRmFormula } from './records'
import { addDays } from './weekStats'

export type Range = '7d' | '30d' | '90d' | '1y' | 'all'
export const RANGES: { id: Range; label: string }[] = [
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: '90d', label: '90D' },
  { id: '1y', label: '1Y' },
  { id: 'all', label: 'All' },
]
const DAYS: Record<Exclude<Range, 'all'>, number> = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 }

/** First date included in the range (the range ends today), or '' for all time. */
export const rangeStart = (range: Range, today: string): string => (range === 'all' ? '' : addDays(today, -(DAYS[range] - 1)))

const inRange = <T extends { date: string }>(rows: T[], range: Range, today: string): T[] => {
  const from = rangeStart(range, today)
  return rows.filter((r) => r.date >= from && r.date <= today)
}
const working = (sets: SetEntry[]) => sets.filter((s) => s.warmup !== true && s.reps > 0)

export interface Tiles {
  workouts: number
  volumeKg: number
  records: number
}

export function tiles(sets: SetEntry[], cardio: CardioEntry[], range: Range, today: string): Tiles {
  const s = working(inRange(sets, range, today))
  const c = inRange(cardio, range, today)
  const from = rangeStart(range, today)
  return {
    workouts: new Set([...s.map((x) => x.date), ...c.map((x) => x.date)]).size,
    volumeKg: s.reduce((t, x) => t + x.weightKg * x.reps, 0),
    records: prEvents(sets).filter((e) => e.date >= from && e.date <= today).length,
  }
}

export interface PrEvent {
  date: string
  exerciseId: string
  kind: 'weight' | '1rm'
  value: number
}

/** Chronological records: a day beats the best of all earlier days for that exercise. The first day is a baseline. */
export function prEvents(all: SetEntry[]): PrEvent[] {
  const byEx = new Map<string, Map<string, SetEntry[]>>()
  for (const s of working(all)) {
    const days = byEx.get(s.exerciseId) ?? new Map<string, SetEntry[]>()
    days.set(s.date, [...(days.get(s.date) ?? []), s])
    byEx.set(s.exerciseId, days)
  }
  const out: PrEvent[] = []
  for (const [exerciseId, days] of byEx) {
    let bestW = -1
    let bestE = -1
    for (const date of [...days.keys()].sort()) {
      const list = days.get(date)!
      const w = Math.max(...list.map((s) => s.weightKg))
      const e = Math.max(...list.map((s) => estimate1RM(s.weightKg, s.reps, 'epley') ?? 0))
      if (bestW >= 0) {
        if (w > bestW) out.push({ date, exerciseId, kind: 'weight', value: w })
        if (e > bestE + 1e-9) out.push({ date, exerciseId, kind: '1rm', value: e })
      }
      bestW = Math.max(bestW, w)
      bestE = Math.max(bestE, e)
    }
  }
  return out.sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1))
}

export const latestPRs = (sets: SetEntry[], n: number): PrEvent[] => prEvents(sets).slice(0, n)

export interface Point {
  date: string
  value: number
}

const weekKey = (date: string): string => {
  const dow = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7
  return addDays(date, -dow)
}

/** Total volume (kg) per week (labelled by its Monday) or per month (YYYY-MM), oldest first. */
export function volumeSeries(sets: SetEntry[], range: Range, today: string, by: 'week' | 'month'): Point[] {
  const out = new Map<string, number>()
  for (const s of working(inRange(sets, range, today))) {
    const key = by === 'week' ? weekKey(s.date) : s.date.slice(0, 7)
    out.set(key, (out.get(key) ?? 0) + s.weightKg * s.reps)
  }
  return [...out].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, value]) => ({ date, value }))
}

/** Best estimated 1RM (kg) per day for one exercise, oldest first. */
export function e1rmSeries(sets: SetEntry[], exerciseId: string, formula: OneRmFormula, range: Range, today: string): Point[] {
  const out = new Map<string, number>()
  for (const s of working(inRange(sets, range, today)).filter((x) => x.exerciseId === exerciseId)) {
    const v = estimate1RM(s.weightKg, s.reps, formula)
    if (v !== null) out.set(s.date, Math.max(out.get(s.date) ?? 0, v))
  }
  return [...out].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, value]) => ({ date, value }))
}

const GROUP_MUSCLE: Partial<Record<MuscleGroup, string>> = {
  chest: 'chest', back: 'lats', shoulders: 'shoulders', biceps: 'biceps', triceps: 'triceps',
  legs: 'quadriceps', core: 'abdominals', glutes: 'glutes', calves: 'calves', forearms: 'forearms',
}

/** Working sets per muscle in the range: primary muscles count 1, secondary 0.5. */
export function muscleSets(sets: SetEntry[], exercises: Exercise[], lib: LibraryExercise[], range: Range, today: string): Record<string, number> {
  const byId = new Map(exercises.map((e) => [e.id, e]))
  const byLib = new Map(lib.map((l) => [l.libId, l]))
  const out: Record<string, number> = {}
  const add = (m: string, n: number) => {
    out[m] = (out[m] ?? 0) + n
  }
  for (const s of working(inRange(sets, range, today))) {
    const ex = byId.get(s.exerciseId)
    if (!ex) continue
    const entry = ex.libId ? byLib.get(ex.libId) : undefined
    if (entry) {
      entry.primary.forEach((m) => add(m, 1))
      entry.secondary.forEach((m) => add(m, 0.5))
    } else if (GROUP_MUSCLE[ex.group]) add(GROUP_MUSCLE[ex.group]!, 1)
  }
  return out
}

export interface WeeklyReport {
  weekStart: string
  workouts: number
  sets: number
  volumeKg: number
  previousVolumeKg: number
  records: number
  cardioMinutes: number
  cardioKm: number
}

/** Summary of the calendar week (Monday start) containing `date`, with the previous week's volume for comparison. */
export function weeklyReport(sets: SetEntry[], cardio: CardioEntry[], date: string): WeeklyReport {
  const start = weekKey(date)
  const end = addDays(start, 6)
  const prevStart = addDays(start, -7)
  const inWeek = (d: string, a: string, b: string) => d >= a && d <= b
  const s = working(sets).filter((x) => inWeek(x.date, start, end))
  const prev = working(sets).filter((x) => inWeek(x.date, prevStart, addDays(start, -1)))
  const c = cardio.filter((x) => inWeek(x.date, start, end))
  const vol = (list: SetEntry[]) => list.reduce((t, x) => t + x.weightKg * x.reps, 0)
  return {
    weekStart: start,
    workouts: new Set([...s.map((x) => x.date), ...c.map((x) => x.date)]).size,
    sets: s.length,
    volumeKg: vol(s),
    previousVolumeKg: vol(prev),
    records: prEvents(sets).filter((e) => inWeek(e.date, start, end)).length,
    cardioMinutes: c.reduce((t, x) => t + (x.minutes ?? 0), 0),
    cardioKm: Math.round(c.reduce((t, x) => t + (x.km ?? 0), 0) * 100) / 100,
  }
}

/** CSV text. Cells that start with = + - @ get a leading apostrophe so spreadsheets do not run them as formulas. */
export function toCsv(rows: (string | number | boolean | undefined)[][]): string {
  const cell = (v: string | number | boolean | undefined) => {
    let t = v === undefined ? '' : String(v)
    if (/^[=+\-@]/.test(t) && typeof v === 'string') t = `'${t}`
    return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  return rows.map((r) => r.map(cell).join(',')).join('\r\n')
}

export function setsCsv(sets: SetEntry[], exercises: Exercise[]): string {
  const name = (id: string) => exercises.find((e) => e.id === id)?.name ?? id
  const rows: (string | number | boolean | undefined)[][] = [['date', 'exercise', 'set', 'weight_kg', 'reps', 'warmup', 'rpe', 'note']]
  for (const s of [...sets].sort((a, b) => (a.date === b.date ? a.setNo - b.setNo : a.date < b.date ? -1 : 1))) {
    rows.push([s.date, name(s.exerciseId), s.setNo, s.weightKg, s.reps, s.warmup ? 'yes' : '', s.rpe, s.note])
  }
  return toCsv(rows)
}
