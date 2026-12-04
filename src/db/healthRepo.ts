import { newId, type GymDb } from './db'
import type { HealthReading, PeriodEntry } from './types'

export type HealthKind = HealthReading['kind']

const CAPS: Record<string, number> = {
  mgdl: 1500,
  percent: 25,
  systolic: 300,
  diastolic: 200,
  pulse: 300,
  total: 2000,
  ldl: 2000,
  hdl: 2000,
  triglycerides: 2000,
  vldl: 2000,
  nonHdl: 2000,
}

const KEYS: Record<HealthKind, { all: string[]; required: boolean }> = {
  sugarFasting: { all: ['mgdl'], required: true },
  sugarPost: { all: ['mgdl'], required: true },
  hba1c: { all: ['percent'], required: true },
  bp: { all: ['systolic', 'diastolic', 'pulse'], required: true },
  chol: { all: ['total', 'ldl', 'hdl', 'triglycerides', 'vldl', 'nonHdl'], required: false },
}

function assertValues(kind: HealthKind, values: Record<string, number>): void {
  const spec = KEYS[kind]
  if (!spec) throw new Error('Unknown kind')
  const given = Object.keys(values)
  for (const k of given) if (!spec.all.includes(k)) throw new Error(`Unexpected field ${k}`)
  for (const k of spec.required ? spec.all : given) {
    const v = values[k]
    if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0 || v > CAPS[k]) throw new Error(`Invalid ${k}`)
  }
  if (!spec.required && given.length === 0) throw new Error('Enter at least one value')
  if (kind === 'bp' && values.diastolic >= values.systolic) throw new Error('Diastolic must be below systolic')
}

export async function addHealth(
  db: GymDb,
  profileId: string,
  kind: HealthKind,
  date: string,
  values: Record<string, number>,
): Promise<HealthReading> {
  assertValues(kind, values)
  const r: HealthReading = { id: newId(), profileId, kind, date, values: { ...values } }
  await db.healthReadings.add(r)
  return r
}

export async function updateHealth(db: GymDb, id: string, values: Record<string, number>): Promise<HealthReading> {
  return db.transaction('rw', db.healthReadings, async () => {
    const cur = await db.healthReadings.get(id)
    if (!cur) throw new Error('Reading not found')
    assertValues(cur.kind, values)
    const next = { ...cur, values: { ...values } }
    await db.healthReadings.put(next)
    return next
  })
}

export async function deleteHealth(db: GymDb, id: string): Promise<void> {
  await db.healthReadings.delete(id)
}

/** Newest date first. */
export async function listHealth(db: GymDb, profileId: string, kind: HealthKind): Promise<HealthReading[]> {
  const rows = await db.healthReadings.where('[profileId+kind]').equals([profileId, kind]).toArray()
  return rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
}

export async function addPeriod(
  db: GymDb,
  profileId: string,
  startDate: string,
  endDate?: string,
): Promise<PeriodEntry> {
  if (!startDate) throw new Error('Start date required')
  if (endDate && endDate < startDate) throw new Error('End date is before start date')
  const p: PeriodEntry = { id: newId(), profileId, startDate, ...(endDate ? { endDate } : {}) }
  await db.periods.add(p)
  return p
}

/** Pass endDate: null to clear the end (ongoing again). */
export async function updatePeriod(
  db: GymDb,
  id: string,
  patch: { startDate?: string; endDate?: string | null },
): Promise<PeriodEntry> {
  return db.transaction('rw', db.periods, async () => {
    const cur = await db.periods.get(id)
    if (!cur) throw new Error('Period not found')
    const startDate = patch.startDate ?? cur.startDate
    const endDate = patch.endDate === undefined ? cur.endDate : patch.endDate || undefined
    if (!startDate) throw new Error('Start date required')
    if (endDate && endDate < startDate) throw new Error('End date is before start date')
    const { endDate: _old, ...rest } = cur
    const next: PeriodEntry = { ...rest, startDate, ...(endDate ? { endDate } : {}) }
    await db.periods.put(next)
    return next
  })
}

export async function deletePeriod(db: GymDb, id: string): Promise<void> {
  await db.periods.delete(id)
}

/** Newest first. */
export async function listPeriods(db: GymDb, profileId: string): Promise<PeriodEntry[]> {
  const rows = await db.periods.where('profileId').equals(profileId).toArray()
  return rows.sort((a, b) => (a.startDate < b.startDate ? 1 : a.startDate > b.startDate ? -1 : 0))
}
