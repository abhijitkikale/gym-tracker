import type { SetEntry } from '../db/types'

export type OneRmFormula = 'epley' | 'brzycki'

/** Estimated one-rep max in kg, or null when the inputs cannot give a sensible value. */
export function estimate1RM(weightKg: number, reps: number, formula: OneRmFormula = 'epley'): number | null {
  if (!(weightKg > 0) || !(reps >= 1) || !Number.isFinite(weightKg) || !Number.isFinite(reps)) return null
  if (formula === 'brzycki') return reps >= 37 ? null : (weightKg * 36) / (37 - reps)
  return weightKg * (1 + reps / 30)
}

export interface ExerciseRecords {
  bestSet: SetEntry
  bestVolumeDay: { date: string; volume: number }
  best1RM: { value: number; date: string; set: SetEntry } | null
}

const working = (sets: SetEntry[]) => sets.filter((s) => s.warmup !== true && s.reps > 0 && s.weightKg >= 0)

/** Best set (heaviest, then most reps), biggest-volume day and best estimated 1RM. Warm-ups are ignored. */
export function exerciseRecords(all: SetEntry[]): ExerciseRecords | null {
  const sets = working(all)
  if (!sets.length) return null
  const bestSet = sets.reduce((m, s) => (s.weightKg > m.weightKg || (s.weightKg === m.weightKg && s.reps > m.reps) ? s : m))
  const perDay = new Map<string, number>()
  for (const s of sets) perDay.set(s.date, (perDay.get(s.date) ?? 0) + s.weightKg * s.reps)
  let bestVolumeDay = { date: '', volume: -1 }
  for (const [date, volume] of perDay) {
    if (volume > bestVolumeDay.volume || (volume === bestVolumeDay.volume && date < bestVolumeDay.date)) bestVolumeDay = { date, volume }
  }
  let best1RM: ExerciseRecords['best1RM'] = null
  for (const s of sets) {
    const v = estimate1RM(s.weightKg, s.reps, 'epley')
    if (v !== null && (!best1RM || v > best1RM.value)) best1RM = { value: v, date: s.date, set: s }
  }
  return { bestSet, bestVolumeDay, best1RM }
}

/** Sets grouped by date, newest date first, sets in order. */
export function historyByDate(sets: SetEntry[]): { date: string; sets: SetEntry[] }[] {
  const byDate = new Map<string, SetEntry[]>()
  for (const s of sets) byDate.set(s.date, [...(byDate.get(s.date) ?? []), s])
  return [...byDate.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([date, list]) => ({ date, sets: list.sort((a, b) => a.setNo - b.setNo) }))
}
