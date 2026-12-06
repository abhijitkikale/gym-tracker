import { ROUTINE_TEMPLATES } from '../data/routineTemplates'
import type { LibraryExercise } from '../data/libraryTypes'
import { findByLibId, normaliseName } from '../lib/library'
import { newId, type GymDb } from './db'
import { ensureExerciseForLib } from './exerciseRepo'
import { SHARED_PROFILE_ID, type Exercise, type Routine, type RoutineItem } from './types'

export async function listRoutines(db: GymDb, profileId: string): Promise<Routine[]> {
  const rows = await db.routines.where('profileId').equals(profileId).toArray()
  return rows.sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.name.localeCompare(b.name)))
}

export function blankRoutine(profileId: string, name = 'New routine'): Routine {
  const now = new Date().toISOString()
  return { id: newId(), profileId, name, items: [], createdAt: now, updatedAt: now }
}

export async function saveRoutine(db: GymDb, routine: Routine): Promise<Routine> {
  const name = routine.name.trim()
  if (!name) throw new Error('Routine name cannot be empty')
  const saved = { ...routine, name, updatedAt: new Date().toISOString() }
  await db.routines.put(saved)
  return saved
}

export async function deleteRoutine(db: GymDb, id: string): Promise<void> {
  await db.routines.delete(id)
}

/** Copies every day of a template into the profile's routines (named "Template: Day" when it has several). */
/** Day type from a template day's name; undefined when it is not obvious. */
export function guessDayType(name: string): string | undefined {
  const n = name.toLowerCase()
  if (/push/.test(n)) return 'push'
  if (/pull/.test(n)) return 'pull'
  if (/leg/.test(n)) return 'legs'
  if (/upper/.test(n)) return 'upper'
  if (/lower/.test(n)) return 'lower'
  if (/full/.test(n)) return 'full'
  if (/cardio/.test(n)) return 'cardio'
  return undefined
}

export async function copyTemplate(db: GymDb, profileId: string, templateId: string): Promise<Routine[]> {
  const t = ROUTINE_TEMPLATES.find((x) => x.id === templateId)
  if (!t) throw new Error('Unknown template')
  const base = Date.now()
  const created: Routine[] = t.routines.map((r, i) => {
    const stamp = new Date(base + i).toISOString()
    return {
      id: newId(),
      profileId,
      name: t.routines.length > 1 ? `${t.name.split(',')[0]}: ${r.name}` : r.name,
      templateId: t.id,
      dayType: guessDayType(r.name),
      items: r.items.map((x) => ({ ...x })),
      createdAt: stamp,
      updatedAt: stamp,
    }
  })
  await db.routines.bulkAdd(created)
  return created
}

export interface ResolvedItem {
  item: RoutineItem
  /** Null when the exercise cannot be found (for example the library failed to load): show `name` only. */
  exercise: Exercise | null
  /** Always something to show. */
  name: string
}

/** Finds or creates the exercise row for each routine item. Never throws for a missing library. */
export async function resolveRoutineItems(db: GymDb, routine: Routine, lib: LibraryExercise[]): Promise<ResolvedItem[]> {
  const out: ResolvedItem[] = []
  for (const item of routine.items) {
    let exercise: Exercise | null = null
    const entry = item.libId ? findByLibId(lib, item.libId) : undefined
    if (entry) exercise = await ensureExerciseForLib(db, entry)
    else if (item.exerciseId) exercise = (await db.exercises.get(item.exerciseId)) ?? null
    if (!exercise && item.libId) exercise = (await db.exercises.where('libId').equals(item.libId).first()) ?? null
    if (!exercise && item.name) {
      const all = await db.exercises.where('profileId').equals(SHARED_PROFILE_ID).toArray()
      exercise = all.find((e) => normaliseName(e.name) === normaliseName(item.name!)) ?? null
    }
    out.push({ item, exercise, name: exercise?.name ?? entry?.name ?? item.name ?? 'Exercise' })
  }
  return out
}
