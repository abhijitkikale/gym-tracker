import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { GymDb, newId } from './db'

test('upgrades a v2 database keeping every row and adding empty new tables', async () => {
  const name = `mig-${newId()}`
  const old = new Dexie(name)
  old.version(1).stores({
    profiles: 'id',
    exercises: 'id, profileId, group',
    workouts: 'id, profileId, [profileId+date]',
    sets: 'id, profileId, exerciseId, [profileId+date]',
    cardio: 'id, profileId, exerciseId, [profileId+date]',
    food: 'id, profileId, [profileId+date]',
    habits: 'id, profileId, [profileId+date]',
    bodyReadings: 'id, profileId, [profileId+part]',
    bodyGoals: 'id, profileId, [profileId+part]',
    healthReadings: 'id, profileId, [profileId+kind]',
    periods: 'id, profileId, startDate',
  })
  old.version(2).stores({ photoNotes: 'id, profileId, [profileId+date]' })
  const rows = {
    profiles: { id: 'p1', name: 'A', sex: 'male', lengthUnit: 'cm', weightUnit: 'kg', sugarUnit: 'mgdl', voiceLang: 'en-IN', goals: {}, toleranceCm: 1 },
    exercises: { id: 'chest-bench-press', profileId: 'shared', name: 'Bench Press', group: 'chest', custom: false },
    workouts: { id: 'w1', profileId: 'p1', date: '2026-01-01' },
    sets: { id: 's1', profileId: 'p1', date: '2026-01-01', exerciseId: 'chest-bench-press', setNo: 1, weightKg: 60, reps: 8 },
    photoNotes: { id: 'n1', profileId: 'p1', date: '2026-01-01', pose: 'front', fileName: 'a.jpg' },
  }
  for (const [t, r] of Object.entries(rows)) await old.table(t).add(r)
  old.close()

  const db = new GymDb(name)
  await db.open()
  for (const [t, r] of Object.entries(rows)) expect(await db.table(t).toArray()).toEqual([r])
  expect(await db.sessions.count()).toBe(0)
  expect(await db.routines.count()).toBe(0)
  expect(await db.programs.count()).toBe(0)
  await db.exercises.update('chest-bench-press', { libId: 'lib:bench-press' })
  expect((await db.exercises.where('libId').equals('lib:bench-press').toArray()).length).toBe(1)
  await db.sets.update('s1', { sessionId: 'x' })
  expect((await db.sets.where('sessionId').equals('x').toArray()).length).toBe(1)
  db.close()
})
