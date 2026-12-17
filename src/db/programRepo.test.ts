import 'fake-indexeddb/auto'
import { openDb } from './db'
import { activeProgram, advanceProgram, currentRoutineId, dayDate, dayOn, missedDay, reconcileProgram, restartProgramOn, shiftProgram, skipCurrentDay, startProgram, stopProgram, swapWithDay } from './programRepo'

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

test('dates are laid out from the start date and a trainer is kept', async () => {
  const db = fresh()
  const p = await startProgram(db, 'p1', 'ppl-3', 2, { startDate: '2026-12-14', trainer: '  Rahul ' })
  expect(p.trainer).toBe('Rahul')
  expect(p.days.map((d) => d.date)).toEqual(['2026-12-14', '2026-12-16', '2026-12-18', '2026-12-21', '2026-12-23', '2026-12-25'])
  expect(dayOn(p, '2026-12-16')?.routineId).toBe(p.days[1].routineId)
  expect(dayOn(p, '2026-12-15')).toBeUndefined()
})

test('a missed day is found, and shifting moves only the days not done yet', async () => {
  const db = fresh()
  const p = await startProgram(db, 'p1', 'ppl-3', 1, { startDate: '2026-12-14' })
  expect(missedDay(p, '2026-12-14')).toBeUndefined()
  expect(missedDay(p, '2026-12-15')?.dayNo).toBe(1)
  await advanceProgram(db, 'p1', p.days[0].routineId)
  await shiftProgram(db, p.id, 3)
  const after = (await db.programs.get(p.id))!
  expect(after.days.map((d) => d.date)).toEqual(['2026-12-14', '2026-12-19', '2026-12-21'])
  await restartProgramOn(db, p.id, '2026-12-30')
  expect((await db.programs.get(p.id))!.days.map((d) => d.date)).toEqual(['2026-12-14', '2026-12-30', '2027-01-01'])
})

test('swapping gives today another day and skipping moves on', async () => {
  const db = fresh()
  const p = await startProgram(db, 'p1', 'ppl-3', 1, { startDate: '2026-12-14' })
  await swapWithDay(db, p.id, { week: 1, dayNo: 3 }, '2026-12-15')
  const s = (await db.programs.get(p.id))!
  expect(s.days[0]).toMatchObject({ routineId: p.days[2].routineId, date: '2026-12-15' })
  expect(s.days[2].routineId).toBe(p.days[0].routineId)
  await skipCurrentDay(db, p.id)
  expect((await db.programs.get(p.id))!.currentPos).toEqual({ week: 1, dayNo: 2 })
})

test('an older program without dates gets them from its start date', async () => {
  const db = fresh()
  const p = await startProgram(db, 'p1', 'ppl-3', 1, { startDate: '2026-12-14' })
  const old = { ...p, days: p.days.map(({ date: _d, ...rest }) => rest) }
  expect(dayDate(old, old.days[1])).toBe('2026-12-16')
})

test('a past planned day with sets logged counts as done even if Finish was never pressed', async () => {
  const db = fresh()
  const p = await startProgram(db, 'p1', 'ppl-3', 1, { startDate: '2026-12-14' })
  await reconcileProgram(db, 'p1', '2026-12-15')
  expect((await activeProgram(db, 'p1'))?.currentPos).toEqual({ week: 1, dayNo: 1 })
  await db.sets.add({ id: 's1', profileId: 'p1', date: '2026-12-14', exerciseId: 'x', setNo: 1, weightKg: 10, reps: 5 } as never)
  await reconcileProgram(db, 'p1', '2026-12-15')
  expect((await activeProgram(db, 'p1'))?.currentPos).toEqual({ week: 1, dayNo: 2 })
  expect(p.days.length).toBe(3)
})
