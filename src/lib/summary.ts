import type { Exercise, RoutineItem, SetEntry } from '../db/types'
import { estimate1RM } from './records'

const working = (sets: SetEntry[]) => sets.filter((s) => s.warmup !== true)

export const volumeKg = (sets: SetEntry[]): number => working(sets).reduce((t, s) => t + s.weightKg * s.reps, 0)

export interface NewRecord {
  exerciseId: string
  kind: 'weight' | '1rm'
  /** kg */
  value: number
}

const best = (sets: SetEntry[]) => {
  let weight = 0
  let oneRm = 0
  for (const s of working(sets)) {
    weight = Math.max(weight, s.weightKg)
    oneRm = Math.max(oneRm, estimate1RM(s.weightKg, s.reps, 'epley') ?? 0)
  }
  return { weight, oneRm }
}

/** Records set today compared with earlier sets. The first time an exercise is done sets a baseline, not a record. */
export function newRecords(today: SetEntry[], earlier: SetEntry[]): NewRecord[] {
  const out: NewRecord[] = []
  for (const exerciseId of new Set(working(today).map((s) => s.exerciseId))) {
    const before = working(earlier).filter((s) => s.exerciseId === exerciseId)
    if (!before.length) continue
    const now = best(today.filter((s) => s.exerciseId === exerciseId))
    const was = best(before)
    if (now.weight > was.weight) out.push({ exerciseId, kind: 'weight', value: now.weight })
    if (now.oneRm > was.oneRm + 1e-9) out.push({ exerciseId, kind: '1rm', value: now.oneRm })
  }
  return out
}

/** Routine items from logged sets: one per exercise, in order of first use, with a rep range from the working sets. */
export function routineItemsFromSets(sets: SetEntry[], exercises: Exercise[]): RoutineItem[] {
  const order: string[] = []
  for (const s of sets) if (!order.includes(s.exerciseId)) order.push(s.exerciseId)
  const items: RoutineItem[] = []
  for (const id of order) {
    const ex = exercises.find((e) => e.id === id)
    const mine = working(sets.filter((s) => s.exerciseId === id))
    if (!ex || !mine.length) continue
    const reps = mine.map((s) => s.reps)
    items.push({
      ...(ex.libId ? { libId: ex.libId } : {}),
      exerciseId: ex.id,
      name: ex.name,
      sets: mine.length,
      repsMin: Math.min(...reps),
      repsMax: Math.max(...reps),
      restSec: 90,
    })
  }
  return items
}
