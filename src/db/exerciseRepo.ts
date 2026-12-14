import { STARTER_EXERCISES } from '../data/exercises'
import type { LibraryExercise } from '../data/libraryTypes'
import { STARTER_LIB_MAP } from '../data/starterLibMap'
import { findByLibId, isCardioLike, loadLibrary, normaliseName } from '../lib/library'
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

/**
 * Sets `libId` on starter rows, from an explicit id map or an exact normalised name match.
 * Each library entry is linked at most once, linked rows are skipped, ids and groups never change.
 * Returns how many rows were linked; safe to run repeatedly.
 */
export async function linkStarters(
  db: GymDb,
  lib: LibraryExercise[],
  map: Record<string, string> = STARTER_LIB_MAP,
): Promise<number> {
  if (!lib.length) return 0
  return db.transaction('rw', db.exercises, async () => {
    const rows = await db.exercises.where('profileId').equals(SHARED_PROFILE_ID).toArray()
    const used = new Set(rows.map((r) => r.libId).filter((x): x is string => !!x))
    const byName = new Map<string, LibraryExercise>()
    for (const e of lib) if (!byName.has(normaliseName(e.name))) byName.set(normaliseName(e.name), e)
    let linked = 0
    for (const row of rows) {
      if (row.custom) continue
      if (row.libId) {
        // keep one name everywhere: the library name
        const own = findByLibId(lib, row.libId)
        if (own && own.name !== row.name) await db.exercises.update(row.id, { name: own.name })
        continue
      }
      const target = (map[row.id] && findByLibId(lib, map[row.id])) || byName.get(normaliseName(row.name))
      if (!target || used.has(target.libId)) continue
      await db.exercises.update(row.id, { libId: target.libId, name: target.name })
      used.add(target.libId)
      linked++
    }
    return linked
  })
}

/** Returns the shared row for a library exercise, creating it on first use. */
export async function ensureExerciseForLib(db: GymDb, entry: LibraryExercise): Promise<Exercise> {
  return db.transaction('rw', db.exercises, async () => {
    const linked = await db.exercises.where('libId').equals(entry.libId).first()
    if (linked) return linked
    const exercise: Exercise = {
      id: entry.libId,
      profileId: SHARED_PROFILE_ID,
      name: entry.name,
      group: isCardioLike(entry) ? 'cardio' : entry.group,
      custom: false,
      libId: entry.libId,
    }
    await db.exercises.put(exercise)
    return exercise
  })
}

/** Seeds starters, then links them to the library. A library that cannot load never blocks startup. */
export async function prepareExercises(db: GymDb): Promise<void> {
  await seedExercises(db)
  try {
    await linkStarters(db, await loadLibrary())
  } catch {
    // linking is best-effort
  }
}

export async function addCustomExercise(
  db: GymDb,
  name: string,
  group: Exercise['group'],
  lib: LibraryExercise[] = [],
): Promise<Exercise> {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('Exercise name cannot be empty')
  if (lib.some((e) => normaliseName(e.name) === normaliseName(trimmed))) {
    throw new Error(`"${trimmed}" already exists in the exercise library`)
  }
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
