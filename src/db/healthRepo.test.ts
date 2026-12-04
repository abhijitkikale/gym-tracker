import 'fake-indexeddb/auto'
import { GymDb, newId } from './db'
import { addHealth, addPeriod, deleteHealth, deletePeriod, listHealth, listPeriods, updateHealth, updatePeriod } from './healthRepo'

const mk = () => new GymDb(`t-${newId()}`)

test('stores bp shape and lists newest first', async () => {
  const db = mk()
  await addHealth(db, 'p', 'bp', '2026-01-01', { systolic: 120, diastolic: 80, pulse: 70 })
  await addHealth(db, 'p', 'bp', '2026-02-01', { systolic: 118, diastolic: 78, pulse: 66 })
  await addHealth(db, 'q', 'bp', '2026-03-01', { systolic: 118, diastolic: 78, pulse: 66 })
  const rows = await listHealth(db, 'p', 'bp')
  expect(rows.map((r) => r.date)).toEqual(['2026-02-01', '2026-01-01'])
  expect(rows[1].values).toEqual({ systolic: 120, diastolic: 80, pulse: 70 })
})

test('rejects invalid values', async () => {
  const db = mk()
  await expect(addHealth(db, 'p', 'bp', '2026-01-01', { systolic: 0, diastolic: 80, pulse: 70 })).rejects.toThrow()
  await expect(addHealth(db, 'p', 'bp', '2026-01-01', { systolic: 80, diastolic: 80, pulse: 70 })).rejects.toThrow()
  await expect(addHealth(db, 'p', 'bp', '2026-01-01', { systolic: 400, diastolic: 80, pulse: 70 })).rejects.toThrow()
  await expect(addHealth(db, 'p', 'sugarFasting', '2026-01-01', { mgdl: NaN })).rejects.toThrow()
  await expect(addHealth(db, 'p', 'sugarFasting', '2026-01-01', { mgdl: 1501 })).rejects.toThrow()
  await expect(addHealth(db, 'p', 'hba1c', '2026-01-01', { percent: 26 })).rejects.toThrow()
  await expect(addHealth(db, 'p', 'chol', '2026-01-01', {})).rejects.toThrow()
  await expect(addHealth(db, 'p', 'chol', '2026-01-01', { total: 2001 })).rejects.toThrow()
  expect(await listHealth(db, 'p', 'bp')).toHaveLength(0)
})

test('chol allows partial values; update and delete', async () => {
  const db = mk()
  const r = await addHealth(db, 'p', 'chol', '2026-01-01', { total: 190, hdl: 50 })
  expect(r.values).toEqual({ total: 190, hdl: 50 })
  const u = await updateHealth(db, r.id, { total: 180 })
  expect(u.values).toEqual({ total: 180 })
  await expect(updateHealth(db, r.id, { total: -1 })).rejects.toThrow()
  await deleteHealth(db, r.id)
  expect(await listHealth(db, 'p', 'chol')).toHaveLength(0)
})

test('periods', async () => {
  const db = mk()
  await addPeriod(db, 'p', '2026-01-01', '2026-01-05')
  const open = await addPeriod(db, 'p', '2026-02-01')
  await expect(addPeriod(db, 'p', '2026-03-05', '2026-03-01')).rejects.toThrow()
  expect((await listPeriods(db, 'p')).map((x) => x.startDate)).toEqual(['2026-02-01', '2026-01-01'])
  await deletePeriod(db, open.id)
  expect(await listPeriods(db, 'p')).toHaveLength(1)
})

test('updatePeriod sets an end date, validates, and can clear it', async () => {
  const db = mk()
  const open = await addPeriod(db, 'p', '2026-02-01')
  const closed = await updatePeriod(db, open.id, { endDate: '2026-02-05' })
  expect(closed).toMatchObject({ id: open.id, startDate: '2026-02-01', endDate: '2026-02-05' })
  await expect(updatePeriod(db, open.id, { endDate: '2026-01-01' })).rejects.toThrow()
  await expect(updatePeriod(db, open.id, { startDate: '2026-03-01' })).rejects.toThrow()
  const reopened = await updatePeriod(db, open.id, { endDate: null })
  expect(reopened.endDate).toBeUndefined()
  expect((await listPeriods(db, 'p'))[0].endDate).toBeUndefined()
})
