import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { openDb, type GymDb } from './db'
import { addCustomExercise, ensureExerciseForLib, linkStarters, listExercises, seedExercises } from './exerciseRepo'
import type { LibraryExercise } from '../data/libraryTypes'
import { STARTER_EXERCISES } from '../data/exercises'
import { SHARED_PROFILE_ID } from './types'

let n = 0
const opened: GymDb[] = []
const fresh = () => {
  const db = openDb(`test-ex-${Date.now()}-${n++}`)
  opened.push(db)
  return db
}

afterEach(async () => {
  while (opened.length) {
    const db = opened.pop()!
    await db.delete()
  }
})

describe('exerciseRepo', () => {
  it('seeds idempotently', async () => {
    const db = fresh()
    await seedExercises(db)
    await seedExercises(db)
    expect(await db.exercises.count()).toBe(STARTER_EXERCISES.length)
    expect((await listExercises(db)).length).toBe(STARTER_EXERCISES.length)
  })

  it('does not remove custom exercises when reseeding', async () => {
    const db = fresh()
    await seedExercises(db)
    const c = await addCustomExercise(db, 'Cable woodchop', 'back')
    await seedExercises(db)
    const all = await listExercises(db)
    expect(all).toHaveLength(STARTER_EXERCISES.length + 1)
    expect(all.find((e) => e.id === c.id)).toEqual(c)
  })

  it('adds a trimmed custom exercise on the shared profile', async () => {
    const db = fresh()
    const c = await addCustomExercise(db, '  Face pull  ', 'shoulders')
    expect(c).toMatchObject({ name: 'Face pull', group: 'shoulders', custom: true, profileId: SHARED_PROFILE_ID })
    expect(await db.exercises.get(c.id)).toEqual(c)
  })

  it('rejects empty names', async () => {
    const db = fresh()
    await expect(addCustomExercise(db, '   ', 'chest')).rejects.toThrow()
  })

  it('rejects a case-insensitive duplicate in the same group but allows another group', async () => {
    const db = fresh()
    await seedExercises(db)
    await expect(addCustomExercise(db, 'hammer CURL', 'biceps')).rejects.toThrow()
    await expect(addCustomExercise(db, ' Hammer curl ', 'biceps')).rejects.toThrow()
    await expect(addCustomExercise(db, 'Hammer curl', 'back')).resolves.toMatchObject({ group: 'back' })
  })
})

const entry = (libId: string, name: string, group: LibraryExercise['group'] = 'chest'): LibraryExercise => ({
  libId, name, group, equipment: 'barbell', category: 'strength', level: 'beginner', primary: [], secondary: [], steps: ['x'], tips: [], mistakes: [], aliases: [], riskTags: [],
})
const BENCH = 'chest-flat-barbell-bench-press'

describe('library linking', () => {
  it('links a starter once, takes the library name, and never changes its id or group', async () => {
    const db = fresh()
    await seedExercises(db)
    const before = await db.exercises.get(BENCH)
    const n = await linkStarters(db, [entry('lib:bench', 'Barbell Bench Press')], { [BENCH]: 'lib:bench' })
    expect(n).toBe(1)
    const after = await db.exercises.get(BENCH)
    expect(after).toEqual({ ...before, libId: 'lib:bench', name: 'Barbell Bench Press' })
  })
  it('is idempotent', async () => {
    const db = fresh()
    await seedExercises(db)
    const lib = [entry('lib:bench', 'Barbell Bench Press')]
    await linkStarters(db, lib, { [BENCH]: 'lib:bench' })
    const snap = await db.exercises.toArray()
    expect(await linkStarters(db, lib, { [BENCH]: 'lib:bench' })).toBe(0)
    expect(await db.exercises.toArray()).toEqual(snap)
  })
  it('links only one of two starters that match the same entry', async () => {
    const db = fresh()
    await seedExercises(db)
    const other = 'chest-flat-dumbbell-press'
    const n = await linkStarters(db, [entry('lib:bench', 'Barbell Bench Press')], { [BENCH]: 'lib:bench', [other]: 'lib:bench' })
    expect(n).toBe(1)
    expect((await db.exercises.where('libId').equals('lib:bench').toArray()).length).toBe(1)
  })
  it('does nothing when the library is empty', async () => {
    const db = fresh()
    await seedExercises(db)
    expect(await linkStarters(db, [])).toBe(0)
  })
  it('ensureExerciseForLib creates a lib: row in the shared profile', async () => {
    const db = fresh()
    const row = await ensureExerciseForLib(db, entry('lib:x', 'Cable Row', 'back'))
    expect(row).toMatchObject({ id: 'lib:x', profileId: SHARED_PROFILE_ID, group: 'back', libId: 'lib:x', custom: false })
    expect(await db.exercises.count()).toBe(1)
  })
  it('ensureExerciseForLib reuses a linked starter instead of adding a second row', async () => {
    const db = fresh()
    await seedExercises(db)
    await linkStarters(db, [entry('lib:bench', 'Barbell Bench Press')], { [BENCH]: 'lib:bench' })
    const count = await db.exercises.count()
    const row = await ensureExerciseForLib(db, entry('lib:bench', 'Barbell Bench Press'))
    expect(row.id).toBe(BENCH)
    expect(await db.exercises.count()).toBe(count)
  })
  it('addCustomExercise rejects a library name', async () => {
    const db = fresh()
    await expect(addCustomExercise(db, ' barbell bench PRESS ', 'chest', [entry('lib:bench', 'Barbell Bench Press')])).rejects.toThrow(
      'already exists in the exercise library',
    )
  })
})
