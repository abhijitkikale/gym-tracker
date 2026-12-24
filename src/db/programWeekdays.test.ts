import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { parseKey } from '../lib/schedule'
import { newId, GymDb } from './db'
import { activeProgram, createProgram, dayDate, editProgram, shiftProgram } from './programRepo'
import { blankRoutine, saveRoutine } from './routineRepo'
import { getActiveProfile } from './profileRepo'

const SUN_THU = [0, 1, 2, 3, 4]
const dates = async (db: GymDb, pid: string) => {
  const p = (await activeProgram(db, pid))!
  return p.days.map((d) => dayDate(p, d))
}
async function setup() {
  const db = new GymDb(`t-${newId()}`)
  const profile = await getActiveProfile(db)
  const routines = []
  for (const n of ['A', 'B', 'C', 'D', 'E']) routines.push(await saveRoutine(db, blankRoutine(profile.id, n)))
  // 2026-12-20 is a Sunday.
  const p = await createProgram(db, profile.id, 'Plan', 2, routines, { startDate: '2026-12-20', weekdays: SUN_THU })
  return { db, profile, p, routines }
}

test('workouts land only on the chosen weekdays, also after shifting', async () => {
  const { db, profile, p } = await setup()
  expect((await dates(db, profile.id)).slice(0, 6)).toEqual(['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-27'])
  await shiftProgram(db, p.id, 1)
  const after = await dates(db, profile.id)
  expect(after.slice(0, 5)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-27'])
  expect(after.every((d) => SUN_THU.includes(parseKey(d).getDay()))).toBe(true)
})

test('editing swaps the order of days and changes the weekdays', async () => {
  const { db, profile, p, routines } = await setup()
  const ids = routines.map((r) => r.id)
  await editProgram(db, p.id, { name: 'New name', weeks: 2, weekdays: [1, 2, 3], routineIds: [ids[1], ids[0], ids[2]] }, '2026-12-20')
  const q = (await activeProgram(db, profile.id))!
  expect(q.name).toBe('New name')
  expect(q.days.slice(0, 3).map((d) => d.routineId)).toEqual([ids[1], ids[0], ids[2]])
  expect((await dates(db, profile.id)).slice(0, 4)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-28'])
})
