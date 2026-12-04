import 'fake-indexeddb/auto'
import { GymDb, newId } from './db'
import { addReading, deleteReading, getGoal, latestReading, listReadings, saveReadingForDate, setGoal, updateReading } from './bodyRepo'

const mk = () => new GymDb(`t-${newId()}`)

test('add, list oldest to newest, latest', async () => {
  const db = mk()
  await addReading(db, 'p', 'chest', '2026-02-01', 102)
  await addReading(db, 'p', 'chest', '2026-01-01', 100)
  await addReading(db, 'q', 'chest', '2026-03-01', 90)
  expect((await listReadings(db, 'p', 'chest')).map((r) => r.value)).toEqual([100, 102])
  expect((await latestReading(db, 'p', 'chest'))?.value).toBe(102)
})

test('rejects invalid values', async () => {
  const db = mk()
  await expect(addReading(db, 'p', 'chest', '2026-01-01', 0)).rejects.toThrow()
  await expect(addReading(db, 'p', 'chest', '2026-01-01', NaN)).rejects.toThrow()
  await expect(addReading(db, 'p', 'chest', '2026-01-01', 1001)).rejects.toThrow()
  await expect(addReading(db, 'p', 'bodyFat', '2026-01-01', 101)).rejects.toThrow()
  await expect(addReading(db, 'p', 'weight', '2026-01-01', 1001)).rejects.toThrow()
  expect(await listReadings(db, 'p', 'chest')).toEqual([])
})

test('update and delete; deleting only reading leaves no latest', async () => {
  const db = mk()
  const r = await addReading(db, 'p', 'waist', '2026-01-01', 80)
  const u = await updateReading(db, r.id, { value: 79 })
  expect(u.value).toBe(79)
  await expect(updateReading(db, r.id, { value: -1 })).rejects.toThrow()
  await deleteReading(db, r.id)
  expect(await latestReading(db, 'p', 'waist')).toBeNull()
})

test('setGoal and clear', async () => {
  const db = mk()
  expect(await getGoal(db, 'p', 'waist')).toBeNull()
  await setGoal(db, 'p', 'waist', 78)
  expect(await getGoal(db, 'p', 'waist')).toBe(78)
  await setGoal(db, 'p', 'waist', null)
  expect(await getGoal(db, 'p', 'waist')).toBeNull()
  await expect(setGoal(db, 'p', 'waist', 0)).rejects.toThrow()
})

test('saveReadingForDate adds once, then updates that day instead of duplicating', async () => {
  const db = mk()
  const a = await saveReadingForDate(db, 'p', 'weight', '2026-05-10', 80)
  const b = await saveReadingForDate(db, 'p', 'weight', '2026-05-10', 79.5)
  await saveReadingForDate(db, 'p', 'weight', '2026-05-09', 81)
  await saveReadingForDate(db, 'q', 'weight', '2026-05-10', 60)
  expect(b.id).toBe(a.id)
  const rows = await listReadings(db, 'p', 'weight')
  expect(rows.map((r) => [r.date, r.value])).toEqual([['2026-05-09', 81], ['2026-05-10', 79.5]])
  await expect(saveReadingForDate(db, 'p', 'weight', '2026-05-10', 0)).rejects.toThrow()
})

test('weight and lean mass are limited to 300 kg', async () => {
  const db = mk()
  await expect(addReading(db, 'p', 'weight', '2026-05-10', 300.1)).rejects.toThrow()
  await expect(addReading(db, 'p', 'leanMass', '2026-05-10', 301)).rejects.toThrow()
  await expect(addReading(db, 'p', 'weight', '2026-05-10', 300)).resolves.toBeTruthy()
})
