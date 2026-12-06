import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { openDb } from './db'
import { seedExercises } from './exerciseRepo'
import { blankRoutine, copyTemplate, deleteRoutine, listRoutines, resolveRoutineItems, saveRoutine } from './routineRepo'
import { ROUTINE_TEMPLATES } from '../data/routineTemplates'
import library from '../data/library.json'
import { CARDIO_LIBRARY } from '../data/cardioLibrary'
import type { LibraryExercise } from '../data/libraryTypes'

const lib = [...(library as LibraryExercise[]), ...CARDIO_LIBRARY]
let n = 0
const fresh = () => openDb(`t-routine-${Date.now()}-${n++}`)

test('every template item points at a real library entry', () => {
  const ids = new Set(lib.map((e) => e.libId))
  for (const t of ROUTINE_TEMPLATES) for (const r of t.routines) for (const i of r.items) expect(ids.has(i.libId!), `${t.id} ${i.libId}`).toBe(true)
})

test('copyTemplate adds one routine per day and listRoutines keeps their order', async () => {
  const db = fresh()
  const made = await copyTemplate(db, 'p1', 'upper-lower-4')
  expect(made.map((r) => r.name)).toEqual(['Upper / Lower: Upper A', 'Upper / Lower: Lower A', 'Upper / Lower: Upper B', 'Upper / Lower: Lower B'])
  expect((await listRoutines(db, 'p1')).map((r) => r.id)).toEqual(made.map((r) => r.id))
  expect(await listRoutines(db, 'other')).toEqual([])
})

test('saveRoutine trims the name and rejects an empty one; deleteRoutine removes it', async () => {
  const db = fresh()
  const r = blankRoutine('p1', '  Arms  ')
  expect((await saveRoutine(db, r)).name).toBe('Arms')
  await expect(saveRoutine(db, { ...r, name: '   ' })).rejects.toThrow('Routine name cannot be empty')
  await deleteRoutine(db, r.id)
  expect(await db.routines.count()).toBe(0)
})

test('resolveRoutineItems creates exercise rows from the library on first use', async () => {
  const db = fresh()
  await seedExercises(db)
  const [r] = await copyTemplate(db, 'p1', 'home-dumbbell-3')
  const resolved = await resolveRoutineItems(db, r, lib)
  expect(resolved.every((x) => x.exercise)).toBe(true)
  expect(resolved[0].exercise!.libId).toBe(r.items[0].libId)
})

test('resolveRoutineItems still gives names when the library is empty', async () => {
  const db = fresh()
  await seedExercises(db)
  const [r] = await copyTemplate(db, 'p1', 'home-dumbbell-3')
  const resolved = await resolveRoutineItems(db, r, [])
  // A matching existing row may supply its own capitalisation, so compare case-insensitively.
  expect(resolved.map((x) => x.name.toLowerCase())).toEqual(r.items.map((i) => i.name!.toLowerCase()))
})

test('deleting a routine leaves other routines intact', async () => {
  const db = fresh()
  const [a, b] = await copyTemplate(db, 'p1', 'ppl-3')
  await deleteRoutine(db, a.id)
  expect((await listRoutines(db, 'p1')).map((r) => r.id)).toContain(b.id)
})
