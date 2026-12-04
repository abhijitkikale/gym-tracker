import type { HealthyRange, Profile } from '../db/types'

export type Ranges = Record<string, HealthyRange>

/** Guide only. To be confirmed with the owner's doctor; editable via Profile.ranges. */
export const DEFAULT_RANGES: Ranges = {
  fasting: { min: 70, max: 99 },
  post: { max: 140, maxExclusive: true },
  hba1c: { max: 5.7, maxExclusive: true },
  systolic: { min: 90, max: 129 },
  diastolic: { min: 60, max: 84 },
  pulse: { min: 60, max: 100 },
  total: { max: 200, maxExclusive: true },
  ldl: { max: 100, maxExclusive: true },
  hdl: { min: 40 },
  triglycerides: { max: 150, maxExclusive: true },
  vldl: { max: 30, maxExclusive: true },
  nonHdl: { max: 130, maxExclusive: true },
}

export const mergeRanges = (custom?: Profile['ranges']): Ranges => ({ ...DEFAULT_RANGES, ...(custom ?? {}) })

export function rangeStatus(metric: string, value: number, ranges: Ranges = DEFAULT_RANGES): 'in' | 'out' {
  const r = ranges[metric]
  if (!r) return 'in'
  if (r.min !== undefined && value < r.min) return 'out'
  if (r.max !== undefined && (r.maxExclusive ? value >= r.max : value > r.max)) return 'out'
  return 'in'
}

const FACTOR = 18.016
const round1 = (n: number): number => Math.round(n * 10) / 10
export const mgdlToMmol = (v: number): number => round1(v / FACTOR)
export const mmolToMgdl = (v: number): number => round1(v * FACTOR)
