import { newId, type GymDb } from './db'
import type { CardioEntry, SetEntry } from './types'
import { capRoute, sampleRoute } from '../lib/walkTracker'

export type CardioFields = Pick<CardioEntry, 'minutes' | 'km' | 'kcal' | 'speed' | 'incline' | 'bpm'>

const CARDIO_KEYS = ['minutes', 'km', 'kcal', 'speed', 'incline', 'bpm'] as const

/**
 * Adds a set. `setNo` is optional: when 1 <= setNo <= existing+1 the set is inserted at that
 * number and later sets of the same exercise and date shift up by one; otherwise (gap or invalid)
 * the next automatic number is used.
 */
export type SetExtras = Partial<Pick<SetEntry, 'sessionId' | 'warmup' | 'rpe' | 'note'>>

/** Keeps only meaningful extras: a true warm-up flag, RPE 1 to 10, a non-empty note, a session id. */
export function cleanExtras(extras: SetExtras = {}): SetExtras {
  const out: SetExtras = {}
  if (extras.sessionId) out.sessionId = extras.sessionId
  if (extras.warmup === true) out.warmup = true
  if (typeof extras.rpe === 'number' && Number.isFinite(extras.rpe) && extras.rpe >= 1 && extras.rpe <= 10) out.rpe = extras.rpe
  const note = extras.note?.trim()
  if (note) out.note = note.slice(0, 200)
  return out
}

export async function addSet(
  db: GymDb,
  profileId: string,
  date: string,
  exerciseId: string,
  weightKg: number,
  reps: number,
  setNo?: number,
  extras?: SetExtras,
): Promise<SetEntry> {
  return db.transaction('rw', db.sets, async () => {
    const existing = (
      await db.sets
        .where('[profileId+date]')
        .equals([profileId, date])
        .filter((s) => s.exerciseId === exerciseId)
        .toArray()
    ).sort((a, b) => a.setNo - b.setNo)
    const next = existing.length + 1
    const at = setNo !== undefined && Number.isInteger(setNo) && setNo >= 1 && setNo <= next ? setNo : next
    for (const s of existing) {
      if (s.setNo >= at) await db.sets.update(s.id, { setNo: s.setNo + 1 })
    }
    const entry: SetEntry = { id: newId(), profileId, date, exerciseId, setNo: at, weightKg, reps, ...cleanExtras(extras) }
    await db.sets.add(entry)
    return entry
  })
}

export async function updateSet(
  db: GymDb,
  id: string,
  patch: Partial<Pick<SetEntry, 'weightKg' | 'reps'>> & SetExtras,
): Promise<void> {
  const clean: Partial<SetEntry> = {}
  if (patch.weightKg !== undefined) clean.weightKg = patch.weightKg
  if (patch.reps !== undefined) clean.reps = patch.reps
  await db.sets.update(id, clean)
}

/** Deletes a set and renumbers the remaining sets of that exercise on that date. */
export async function deleteSet(db: GymDb, id: string): Promise<void> {
  await db.transaction('rw', db.sets, async () => {
    const target = await db.sets.get(id)
    if (!target) return
    await db.sets.delete(id)
    const rest = (
      await db.sets
        .where('[profileId+date]')
        .equals([target.profileId, target.date])
        .filter((s) => s.exerciseId === target.exerciseId)
        .toArray()
    ).sort((a, b) => a.setNo - b.setNo)
    for (let i = 0; i < rest.length; i++) {
      if (rest[i].setNo !== i + 1) await db.sets.update(rest[i].id, { setNo: i + 1 })
    }
  })
}

export async function listSets(db: GymDb, profileId: string, date: string): Promise<SetEntry[]> {
  const rows = await db.sets.where('[profileId+date]').equals([profileId, date]).toArray()
  return rows.sort((a, b) =>
    a.exerciseId === b.exerciseId ? a.setNo - b.setNo : a.exerciseId < b.exerciseId ? -1 : 1,
  )
}

/** Sets of the most recent earlier date on which the exercise was done, or null. */
export async function lastTime(
  db: GymDb,
  profileId: string,
  exerciseId: string,
  beforeDate: string,
): Promise<SetEntry[] | null> {
  const rows = await db.sets
    .where('exerciseId')
    .equals(exerciseId)
    .filter((s) => s.profileId === profileId && s.date < beforeDate)
    .toArray()
  if (!rows.length) return null
  const latest = rows.reduce((m, s) => (s.date > m ? s.date : m), '')
  return rows.filter((s) => s.date === latest).sort((a, b) => a.setNo - b.setNo)
}

/** `month` is 1-12. Days (1-31) that have at least one set or cardio entry. */
export async function daysWithWorkouts(
  db: GymDb,
  profileId: string,
  year: number,
  month: number,
): Promise<Set<number>> {
  const prefix = `${year}-${String(month).padStart(2, '0')}`
  const range: [string[], string[]] = [[profileId, `${prefix}-01`], [profileId, `${prefix}-31`]]
  const [sets, cardio] = await Promise.all([
    db.sets.where('[profileId+date]').between(range[0], range[1], true, true).toArray(),
    db.cardio.where('[profileId+date]').between(range[0], range[1], true, true).toArray(),
  ])
  return new Set([...sets, ...cardio].map((r) => Number(r.date.slice(8, 10))))
}

function cleanCardio(fields: Partial<CardioFields>): Partial<CardioFields> {
  const out: Partial<CardioFields> = {}
  for (const k of CARDIO_KEYS) {
    const v = fields[k]
    if (v === undefined) continue
    if (!(typeof v === 'number' && Number.isFinite(v) && v > 0)) throw new Error(`${k} must be a positive number`)
    out[k] = v
  }
  return out
}

export const MAX_SAVED_POINTS = 2000
const roundSegments = (segs: [number, number][][]): [number, number][][] =>
  segs.map((s) => s.map(([a, b]) => [Math.round(a * 1e5) / 1e5, Math.round(b * 1e5) / 1e5] as [number, number]))

export async function addCardio(
  db: GymDb,
  profileId: string,
  date: string,
  exerciseId: string,
  fields: Partial<CardioFields>,
  segments?: [number, number][][],
): Promise<CardioEntry> {
  const clean = cleanCardio(fields)
  if (!Object.keys(clean).length) throw new Error('Enter at least one cardio value')
  const entry: CardioEntry = { id: newId(), profileId, date, exerciseId, ...clean }
  const stored = segments ? roundSegments(capRoute(segments, MAX_SAVED_POINTS)).filter((s) => s.length > 0) : []
  if (stored.flat().length >= 2) {
    entry.routeSegments = stored
    entry.route = sampleRoute(stored)
  }
  await db.cardio.add(entry)
  return entry
}

export async function updateCardio(db: GymDb, id: string, patch: Partial<CardioFields>): Promise<void> {
  await db.cardio.update(id, cleanCardio(patch))
}

export async function deleteCardio(db: GymDb, id: string): Promise<void> {
  await db.cardio.delete(id)
}

export async function listCardio(db: GymDb, profileId: string, date: string): Promise<CardioEntry[]> {
  return db.cardio.where('[profileId+date]').equals([profileId, date]).toArray()
}

/** Every set of one exercise for the profile, oldest date first. */
export async function setsForExercise(db: GymDb, profileId: string, exerciseId: string): Promise<SetEntry[]> {
  const rows = await db.sets
    .where('exerciseId')
    .equals(exerciseId)
    .filter((s) => s.profileId === profileId)
    .toArray()
  return rows.sort((a, b) => (a.date === b.date ? a.setNo - b.setNo : a.date < b.date ? -1 : 1))
}

/** Every cardio entry of one exercise for the profile, oldest date first. */
export async function cardioForExercise(db: GymDb, profileId: string, exerciseId: string): Promise<CardioEntry[]> {
  const rows = await db.cardio
    .where('exerciseId')
    .equals(exerciseId)
    .filter((c) => c.profileId === profileId)
    .toArray()
  return rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

/** The exercise (strength or cardio) trained on the latest date, or null when nothing is logged. */
export async function lastTrainedExerciseId(db: GymDb, profileId: string): Promise<string | null> {
  const [sets, cardio] = await Promise.all([
    db.sets.where('profileId').equals(profileId).toArray(),
    db.cardio.where('profileId').equals(profileId).toArray(),
  ])
  let best: { date: string; id: string } | null = null
  for (const r of [...sets, ...cardio]) if (!best || r.date >= best.date) best = { date: r.date, id: r.exerciseId }
  return best ? best.id : null
}
