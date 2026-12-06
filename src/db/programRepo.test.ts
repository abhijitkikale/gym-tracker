import 'fake-indexeddb/auto'
import { openDb } from './db'
import { activeProgram, advanceProgram, currentRoutineId, startProgram, stopProgram } from './programRepo'

let n = 0
const fresh = () => openDb(`t-prog-${Date.now()}-${n++}`)

test('starts a program from a template with one day per routine per week', async () => {
  const db = fresh()
  const p = await startProgram(db, 'p1', 'ppl-3', 4)
  expect(p.days).toHaveLength(12)
  expect(await db.routines.count()).toBe(3)
  expect((await activeProgram(db, 'p1'))?.id).toBe(p.id)
  expect(currentRoutineId(p)).toBe(p.days[0].routineId)
})

test('only the current day advances the program and the last day ends it', async () => {
  const db = fresh()
  const p = await startProgram(db, 'p1', 'ppl-3', 1)
  await advanceProgram(db, 'p1', p.days[2].routineId)
  expect((await activeProgram(db, 'p1'))?.currentPos).toEqual({ week: 1, dayNo: 1 })
  await advanceProgram(db, 'p1', p.days[0].routineId)
  expect((await activeProgram(db, 'p1'))?.currentPos).toEqual({ week: 1, dayNo: 2 })
  await advanceProgram(db, 'p1', p.days[1].routineId)
  await advanceProgram(db, 'p1', p.days[2].routineId)
  expect(await activeProgram(db, 'p1')).toBeUndefined()
})

test('a new program replaces the active one and stop ends it', async () => {
  const db = fresh()
  const a = await startProgram(db, 'p1', 'ppl-3', 1)
  const b = await startProgram(db, 'p1', 'full-body-3', 1)
  expect((await activeProgram(db, 'p1'))?.id).toBe(b.id)
  expect((await db.programs.get(a.id))?.active).toBe(false)
  await stopProgram(db, b.id)
  expect(await activeProgram(db, 'p1')).toBeUndefined()
  await expect(startProgram(db, 'p1', 'nope')).rejects.toThrow()
})
