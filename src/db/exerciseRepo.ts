import { STARTER_EXERCISES } from '../data/exercises'
import { newId, type GymDb } from './db'
import { SHARED_PROFILE_ID, type Exercise } from './types'

/**
 * Inserts the starter exercises that are missing. Existing rows (starter or custom)
 * are left untouched, so it is safe to call on every app start.
 */
export async function seedExercises(db: GymDb): Promise<void> {
  await db.transaction('rw', db.exercises, async () => {
    const existing = new Set(await db.exercises.toCollection().primaryKeys())
    const missing = STARTER_EXERCISES.filter((e) => !existing.has(e.id))
    if (missing.length) await db.exercises.bulkAdd(missing)
  })
}

export async function listExercises(db: GymDb): Promise<Exercise[]> {
  return db.exercises.where('profileId').equals(SHARED_PROFILE_ID).toArray()
}

export async function addCustomExercise(db: GymDb, name: string, group: Exercise['group']): Promise<Exercise> {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('Exercise name cannot be empty')
  return db.transaction('rw', db.exercises, async () => {
    const lower = trimmed.toLowerCase()
    const inGroup = await db.exercises.where('group').equals(group).toArray()
    if (inGroup.some((e) => e.name.trim().toLowerCase() === lower)) {
      throw new Error(`"${trimmed}" already exists in ${group}`)
    }
    const exercise: Exercise = { id: newId(), profileId: SHARED_PROFILE_ID, name: trimmed, group, custom: true }
    await db.exercises.add(exercise)
    return exercise
  })
}
