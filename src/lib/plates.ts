import type { SetEntry } from '../db/types'
import type { WeightUnit } from './units'

export const PLATE_SETS: Record<WeightUnit, { bar: number; plates: number[] }> = {
  kg: { bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] },
  lb: { bar: 45, plates: [45, 35, 25, 10, 5, 2.5] },
}

export interface PlateResult {
  /** Plates to load on each side, heaviest first. */
  plates: number[]
  /** Weight that cannot be made with the plates, in the same unit (0 when exact). */
  remainder: number
  belowBar: boolean
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** Plates per side for a target total weight. All values are in the same unit. */
export function platesPerSide(target: number, bar: number, available: number[]): PlateResult {
  if (!(target >= bar)) return { plates: [], remainder: 0, belowBar: true }
  let perSide = round2((target - bar) / 2)
  const plates: number[] = []
  for (const p of [...available].sort((a, b) => b - a)) {
    while (perSide + 1e-9 >= p) {
      plates.push(p)
      perSide = round2(perSide - p)
    }
  }
  return { plates, remainder: round2(perSide * 2), belowBar: false }
}

/** Suggests adding weight when every set last time reached the top of the rep range. */
export function progressionHint(
  lastSets: SetEntry[] | null,
  item: { sets: number; repsMax: number },
  unit: WeightUnit,
): string | null {
  const work = (lastSets ?? []).filter((s) => !s.warmup)
  if (work.length < item.sets || work.some((s) => s.reps < item.repsMax)) return null
  const top = Math.max(...work.map((s) => s.weightKg))
  const next = Math.round((unit === 'kg' ? top + 2.5 : (top / 0.45359237 + 5) * 0.45359237) * 100) / 100
  const shown = unit === 'kg' ? next : Math.round(next / 0.45359237)
  return `You reached ${item.repsMax} reps on every set last time. Try ${shown} ${unit}.`
}
