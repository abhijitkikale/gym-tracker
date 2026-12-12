import type { CardioEntry, SetEntry } from '../db/types'

/** Epley estimate of a one-rep max; a single rep is the weight itself. */
export const epley = (weightKg: number, reps: number): number => (reps <= 1 ? weightKg : weightKg * (1 + reps / 30))

export interface Session {
  date: string
  sets: SetEntry[]
  topKg: number
  volumeKg: number
  e1rmKg: number
}

export interface CardioSession {
  date: string
  minutes: number
  km: number
}

/** The heaviest set (ties: more reps), or undefined when there are none. */
export function bestSet(sets: SetEntry[]): SetEntry | undefined {
  return sets.reduce<SetEntry | undefined>(
    (m, s) => (!m || s.weightKg > m.weightKg || (s.weightKg === m.weightKg && s.reps > m.reps) ? s : m),
    undefined,
  )
}

/** Groups sets by date, oldest first. */
export function toSessions(sets: SetEntry[]): Session[] {
  const byDate = new Map<string, SetEntry[]>()
  for (const s of sets) byDate.set(s.date, [...(byDate.get(s.date) ?? []), s])
  return [...byDate.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, list]) => {
      const ordered = [...list].sort((a, b) => a.setNo - b.setNo)
      return {
        date,
        sets: ordered,
        topKg: Math.max(...ordered.map((s) => s.weightKg)),
        volumeKg: ordered.reduce((t, s) => t + s.weightKg * s.reps, 0),
        e1rmKg: Math.max(...ordered.map((s) => epley(s.weightKg, s.reps))),
      }
    })
}

export function toCardioSessions(entries: CardioEntry[]): CardioSession[] {
  const byDate = new Map<string, CardioSession>()
  for (const e of entries) {
    const cur = byDate.get(e.date) ?? { date: e.date, minutes: 0, km: 0 }
    cur.minutes += e.minutes ?? 0
    cur.km += e.km ?? 0
    byDate.set(e.date, cur)
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

/** Date (YYYY-MM-DD) of the first session that reached the heaviest top-set weight, or null. */
export function prDate(sessions: Session[]): string | null {
  let best = -1
  let date: string | null = null
  for (const s of sessions) {
    if (s.topKg > best) {
      best = s.topKg
      date = s.date
    }
  }
  return date
}

/** Keeps rows whose date is on or after `since` (null keeps all). */
export const sinceDate = <T extends { date: string }>(rows: T[], since: string | null): T[] =>
  since === null ? rows : rows.filter((r) => r.date >= since)

/** `key` shifted by `days` calendar days (local time). */
export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number)
  const dt = new Date(y, m - 1, d + days)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

/** The last `n` date keys ending at `end`, oldest first. */
export const lastDays = (end: string, n: number): string[] =>
  Array.from({ length: n }, (_, i) => addDays(end, i - (n - 1)))

export interface GroupStat {
  group: string
  /** Working sets (warm-ups left out) in the period. */
  sets: number
  volumeKg: number
  /** Distinct days trained in the period. */
  days: number
  lastDate: string | null
  /** Volume in the equal-length period before this one. */
  prevVolumeKg: number
  /** Percent change against the previous period; null when there was nothing before. */
  changePct: number | null
}

/**
 * Per muscle group totals for the `days` days ending at `end`, compared with the `days` days before.
 * `groupOf` maps an exercise id to its group; sets of unknown exercises are ignored.
 */
export function groupStats(
  sets: SetEntry[],
  groupOf: (exerciseId: string) => string | undefined,
  groups: string[],
  end: string,
  days: number,
): GroupStat[] {
  const from = addDays(end, -(days - 1))
  const prevFrom = addDays(from, -days)
  return groups.map((group) => {
    let n = 0
    let vol = 0
    let prev = 0
    let last: string | null = null
    const dates = new Set<string>()
    for (const s of sets) {
      if (s.warmup || groupOf(s.exerciseId) !== group || s.date > end) continue
      const v = s.weightKg * s.reps
      if (s.date >= from) {
        n += 1
        vol += v
        dates.add(s.date)
        if (!last || s.date > last) last = s.date
      } else if (s.date >= prevFrom) prev += v
    }
    return { group, sets: n, volumeKg: vol, days: dates.size, lastDate: last, prevVolumeKg: prev, changePct: prev > 0 ? Math.round(((vol - prev) / prev) * 100) : null }
  })
}

/** Weekly training volume of one group: `weeks` points, oldest first, each dated by the week's last day. */
export function weeklyGroupVolume(
  sets: SetEntry[],
  groupOf: (exerciseId: string) => string | undefined,
  group: string,
  end: string,
  weeks: number,
): { date: string; value: number }[] {
  return Array.from({ length: weeks }, (_, i) => {
    const to = addDays(end, -7 * (weeks - 1 - i))
    const from = addDays(to, -6)
    let value = 0
    for (const s of sets) if (!s.warmup && s.date >= from && s.date <= to && groupOf(s.exerciseId) === group) value += s.weightKg * s.reps
    return { date: to, value }
  })
}
