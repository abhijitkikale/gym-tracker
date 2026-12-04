import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { openDb, type GymDb } from './db'
import { addCustomExercise, listExercises, seedExercises } from './exerciseRepo'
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
