import 'fake-indexeddb/auto'
import { GymDb, newId } from './db'
import { exportAll, importAll } from './backup'
import { getActiveProfile } from './profileRepo'
import { seedExercises } from './exerciseRepo'
import { addSet } from './workoutRepo'
import { setHabits } from './dailyRepo'
import { setGoal, addReading } from './bodyRepo'
import { hasSampleData, loadSampleData, removeSampleData, buildSampleData, SAMPLE_PREFIX } from './sampleData'

const TODAY = '2026-12-04'
async function setup() {
  const db = new GymDb(`t-${newId()}`)
  const p = await getActiveProfile(db)
  await seedExercises(db)
  return { db, p }
}
const snapshot = async (db: GymDb) => {
  const out: Record<string, unknown[]> = {}
  for (const t of db.tables) out[t.name] = (await t.toArray()).sort((a: any, b: any) => (a.id < b.id ? -1 : 1))
  return out
}

test('generation is deterministic and covers every area within ~90 days', () => {
  const a = buildSampleData('p1', TODAY)
  expect(buildSampleData('p1', TODAY)).toEqual(a)
  expect(a.sets.length).toBeGreaterThan(150)
  expect(a.cardio.length).toBeGreaterThan(3)
  expect(new Set(a.sets.map((s) => s.exerciseId)).size).toBe(8)
  expect(new Set(a.healthReadings.map((h) => h.kind))).toEqual(new Set(['sugarFasting', 'sugarPost', 'hba1c', 'bp', 'chol']))
  expect(new Set(a.bodyReadings.map((r) => r.part))).toContain('waist')
  expect(a.food.length).toBeGreaterThan(150)
  expect(a.habits.length).toBeGreaterThan(70)
  const dates = [...a.sets, ...a.food, ...a.habits, ...a.bodyReadings, ...a.healthReadings].map((r) => r.date)
  expect(dates.every((d) => d <= TODAY && d >= '2026-09-01')).toBe(true)
  for (const k of ['sets', 'cardio', 'food', 'bodyReadings', 'healthReadings'] as const) {
    expect(a[k].every((r) => r.id.startsWith(SAMPLE_PREFIX))).toBe(true)
  }
})

test('load adds rows, reports the count, and is idempotent', async () => {
  const { db, p } = await setup()
  expect(await hasSampleData(db, p.id)).toBe(false)
  const n = await loadSampleData(db, p.id, TODAY)
  expect(n).toBeGreaterThan(500)
  expect(await hasSampleData(db, p.id)).toBe(true)
  const first = await snapshot(db)
  expect(await loadSampleData(db, p.id, TODAY)).toBe(n)
  expect(await snapshot(db)).toEqual(first)
})

test('remove deletes exactly the sample rows and leaves real ones untouched', async () => {
  const { db, p } = await setup()
  await addSet(db, p.id, TODAY, 'chest-flat-barbell-bench-press', 60, 8)
  await setHabits(db, p.id, '2026-12-01', { waterGlasses: 3 })
  await setGoal(db, p.id, 'chest', 105)
  await addReading(db, p.id, 'weight', '2026-12-02', 80)
  const before = await snapshot(db)
  const n = await loadSampleData(db, p.id, TODAY)
  expect(await removeSampleData(db, p.id)).toBe(n)
  expect(await snapshot(db)).toEqual(before)
  expect(await hasSampleData(db, p.id)).toBe(false)
})

test('real entries win: same-key habits, goals and busy days are skipped', async () => {
  const { db, p } = await setup()
  await setHabits(db, p.id, '2026-12-01', { waterGlasses: 3 })
  await setGoal(db, p.id, 'waist', 85)
  await addSet(db, p.id, TODAY, 'chest-flat-barbell-bench-press', 60, 8)
  await loadSampleData(db, p.id, TODAY)
  expect((await db.habits.get(`${p.id}:2026-12-01`))?.waterGlasses).toBe(3)
  expect((await db.habits.get(`${p.id}:2026-12-01`))?.sample).toBeUndefined()
  expect((await db.bodyGoals.get(`${p.id}:waist`))?.value).toBe(85)
  expect(await db.sets.where('[profileId+date]').equals([p.id, TODAY]).count()).toBe(1)
})

test('editing a sample habit day makes it a real one that removal keeps', async () => {
  const { db, p } = await setup()
  await loadSampleData(db, p.id, TODAY)
  await setHabits(db, p.id, '2026-12-01', { waterGlasses: 11 })
  await removeSampleData(db, p.id)
  expect((await db.habits.get(`${p.id}:2026-12-01`))?.waterGlasses).toBe(11)
})

test('backup round trip accepts sample rows', async () => {
  const { db, p } = await setup()
  await loadSampleData(db, p.id, TODAY)
  const file = JSON.parse(JSON.stringify(await exportAll(db)))
  const target = new GymDb(`t-${newId()}`)
  await importAll(target, file)
  expect(await snapshot(target)).toEqual(await snapshot(db))
})
