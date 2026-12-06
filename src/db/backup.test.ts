import 'fake-indexeddb/auto'
import { GymDb, newId } from './db'
import { BackupError, exportAll, importAll, parseBackup, shouldRemindBackup } from './backup'
import { getActiveProfile } from './profileRepo'
import { addReading } from './bodyRepo'
import { seedExercises } from './exerciseRepo'

const fresh = () => new GymDb(`t-${newId()}`)

async function populated() {
  const db = fresh()
  const p = await getActiveProfile(db)
  await seedExercises(db)
  await addReading(db, p.id, 'chest', '2026-01-01', 100)
  return { db, p }
}

const snapshot = async (db: GymDb) => {
  const out: Record<string, unknown[]> = {}
  for (const t of db.tables) out[t.name] = (await t.toArray()).sort((a: any, b: any) => (a.id < b.id ? -1 : 1))
  return out
}

test('export then import into an empty db gives identical rows', async () => {
  const { db } = await populated()
  const file = await exportAll(db)
  expect(file.version).toBe(1)
  const target = fresh()
  await importAll(target, JSON.parse(JSON.stringify(file)))
  expect(await snapshot(target)).toEqual(await snapshot(db))
})

test('invalid inputs throw BackupError and leave existing rows unchanged', async () => {
  const { db } = await populated()
  const before = await snapshot(db)
  const good = await exportAll(db)
  const clone = () => JSON.parse(JSON.stringify(good))

  const missing = clone()
  delete missing.tables.sets
  const malformed = clone()
  malformed.tables.exercises.splice(5, 0, 'oops')
  const noProfile = clone()
  delete noProfile.tables.bodyReadings[0].profileId
  const noId = clone()
  noId.tables.profiles[0].id = 5
  const notArray = clone()
  notArray.tables.food = {}

  const bad: unknown[] = [
    null,
    'not json',
    { ...clone(), version: 2 },
    missing,
    malformed,
    noProfile,
    noId,
    notArray,
  ]
  for (const b of bad) {
    await expect(importAll(db, b)).rejects.toBeInstanceOf(BackupError)
    expect(await snapshot(db)).toEqual(before)
  }
  expect(() => parseBackup('not json')).toThrow(BackupError)
  expect(parseBackup('{"a":1}')).toEqual({ a: 1 })
})

test('rejects profile shapes that would leave the app unusable', async () => {
  const { db } = await populated()
  const before = await snapshot(db)
  const good = await exportAll(db)
  const clone = () => JSON.parse(JSON.stringify(good))

  const noGoals = clone()
  delete noGoals.tables.profiles[0].goals
  const badSex = clone()
  badSex.tables.profiles[0].sex = 'x'
  const badLength = clone()
  badLength.tables.profiles[0].lengthUnit = 'ft'
  const badWeight = clone()
  badWeight.tables.profiles[0].weightUnit = 'st'
  const noProfiles = clone()
  noProfiles.tables.profiles = []
  const orphan = clone()
  orphan.tables.bodyReadings[0].profileId = 'someone-else'

  for (const b of [noGoals, badSex, badLength, badWeight, noProfiles, orphan]) {
    await expect(importAll(db, b)).rejects.toBeInstanceOf(BackupError)
    expect(await snapshot(db)).toEqual(before)
  }
})

test('a failure mid-write rolls back and keeps previous data', async () => {
  const { db } = await populated()
  const before = await snapshot(db)
  const file = await exportAll(db)
  // duplicate id passes validation but fails bulkAdd after other tables were cleared/written
  file.tables.bodyReadings.push({ ...(file.tables.bodyReadings[0] as object) })
  await expect(importAll(db, file)).rejects.toBeInstanceOf(BackupError)
  expect(await snapshot(db)).toEqual(before)
})

test('rejects an oversized backup', async () => {
  const db = fresh()
  const file = await exportAll(db)
  file.tables.food = new Array(500_001).fill({ id: 'x', profileId: 'p' })
  await expect(importAll(db, file)).rejects.toBeInstanceOf(BackupError)
})

test('backup reminder logic', () => {
  const now = new Date('2026-06-15T12:00:00Z')
  const ago = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString()
  expect(shouldRemindBackup(undefined, now)).toBe(true)
  expect(shouldRemindBackup('garbage', now)).toBe(true)
  expect(shouldRemindBackup(ago(13), now)).toBe(false)
  expect(shouldRemindBackup(ago(14), now)).toBe(true)
})

test('restores a backup that has no sessions, routines or programs', async () => {
  const { db } = await populated()
  const file = JSON.parse(JSON.stringify(await exportAll(db)))
  delete file.tables.sessions
  delete file.tables.routines
  delete file.tables.programs
  const target = fresh()
  await importAll(target, file)
  expect(await target.sessions.count()).toBe(0)
  expect(await target.routines.count()).toBe(0)
  expect(await target.programs.count()).toBe(0)
  expect(await target.exercises.count()).toBe(await db.exercises.count())
})

test('round-trips sessions, routines and programs', async () => {
  const { db, p } = await populated()
  await db.sessions.add({ id: 's1', profileId: p.id, date: '2026-01-01', startedAt: '2026-01-01T10:00:00Z' })
  await db.routines.add({ id: 'r1', profileId: p.id, name: 'Push', items: [{ libId: 'lib:bench-press', sets: 3, repsMin: 6, repsMax: 8 }], createdAt: 'a', updatedAt: 'a' })
  await db.programs.add({ id: 'g1', profileId: p.id, name: 'P', weeks: 4, days: [{ week: 1, dayNo: 1, routineId: 'r1' }], currentPos: { week: 1, dayNo: 1 }, active: true })
  const file = JSON.parse(JSON.stringify(await exportAll(db)))
  const target = fresh()
  await importAll(target, file)
  expect(await snapshot(target)).toEqual(await snapshot(db))
})
