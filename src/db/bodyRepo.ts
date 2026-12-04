import type { ReadingKey } from '../lib/bodyParts'
import { newId, type GymDb } from './db'
import type { BodyReading } from './types'

const maxFor = (part: string): number => (part === 'bodyFat' ? 100 : part === 'weight' || part === 'leanMass' ? 300 : 1000)

function assertValue(part: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0 || value > maxFor(part)) {
    throw new Error(`Invalid value for ${part}`)
  }
}

/** value: cm for body parts, kg for weight/leanMass, percent for bodyFat. */
export async function addReading(
  db: GymDb,
  profileId: string,
  part: ReadingKey,
  date: string,
  value: number,
): Promise<BodyReading> {
  assertValue(part, value)
  const r: BodyReading = { id: newId(), profileId, part, date, value }
  await db.bodyReadings.add(r)
  return r
}

export async function updateReading(
  db: GymDb,
  id: string,
  patch: { date?: string; value?: number },
): Promise<BodyReading> {
  return db.transaction('rw', db.bodyReadings, async () => {
    const current = await db.bodyReadings.get(id)
    if (!current) throw new Error('Reading not found')
    const next = { ...current, ...patch }
    assertValue(next.part, next.value)
    await db.bodyReadings.put(next)
    return next
  })
}

export async function deleteReading(db: GymDb, id: string): Promise<void> {
  await db.bodyReadings.delete(id)
}

/** Oldest first, newest last. */
export async function listReadings(db: GymDb, profileId: string, part: ReadingKey): Promise<BodyReading[]> {
  const rows = await db.bodyReadings.where('[profileId+part]').equals([profileId, part]).toArray()
  return rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

export async function latestReading(db: GymDb, profileId: string, part: ReadingKey): Promise<BodyReading | null> {
  const rows = await listReadings(db, profileId, part)
  return rows.length ? rows[rows.length - 1] : null
}

export async function setGoal(db: GymDb, profileId: string, part: ReadingKey, value: number | null): Promise<void> {
  const id = `${profileId}:${part}`
  if (value === null) {
    await db.bodyGoals.delete(id)
    return
  }
  assertValue(part, value)
  await db.bodyGoals.put({ id, profileId, part, value })
}

export async function getGoal(db: GymDb, profileId: string, part: ReadingKey): Promise<number | null> {
  const g = await db.bodyGoals.get(`${profileId}:${part}`)
  return g ? g.value : null
}

/**
 * Saves one reading for a day: updates that day's existing row (the latest one if several), otherwise
 * adds a new row. Used by quick weight entry so a day never gets duplicate readings.
 */
export async function saveReadingForDate(
  db: GymDb,
  profileId: string,
  part: ReadingKey,
  date: string,
  value: number,
): Promise<BodyReading> {
  assertValue(part, value)
  return db.transaction('rw', db.bodyReadings, async () => {
    const rows = await db.bodyReadings.where('[profileId+part]').equals([profileId, part]).filter((r) => r.date === date).toArray()
    if (rows.length === 0) {
      const r: BodyReading = { id: newId(), profileId, part, date, value }
      await db.bodyReadings.add(r)
      return r
    }
    const next = { ...rows[rows.length - 1], value }
    await db.bodyReadings.put(next)
    return next
  })
}
