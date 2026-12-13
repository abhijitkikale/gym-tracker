import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { GymDb, newId } from './db'
import {
  addCardio,
  addSet,
  daysWithWorkouts,
  deleteCardio,
  deleteSet,
  lastTime,
  listCardio,
  listSets,
  setsForExercise,
  cardioForExercise,
  lastTrainedExerciseId,
  updateCardio,
  updateSet,
} from './workoutRepo'

let db: GymDb
beforeEach(() => {
  db = new GymDb(`t-${newId()}`)
})

describe('workoutRepo', () => {
  it('numbers sets automatically per date and exercise', async () => {
    const a = await addSet(db, 'p', '2026-11-01', 'bench', 60, 10)
    const b = await addSet(db, 'p', '2026-11-01', 'bench', 62.5, 8)
    const c = await addSet(db, 'p', '2026-11-01', 'squat', 80, 5)
    expect([a.setNo, b.setNo, c.setNo]).toEqual([1, 2, 1])
    expect((await listSets(db, 'p', '2026-11-01')).length).toBe(3)
  })

  it('deleting set 1 renumbers set 2 to 1', async () => {
    const a = await addSet(db, 'p', '2026-11-01', 'bench', 60, 10)
    const b = await addSet(db, 'p', '2026-11-01', 'bench', 62, 8)
    await deleteSet(db, a.id)
    const left = await listSets(db, 'p', '2026-11-01')
    expect(left).toHaveLength(1)
    expect(left[0].id).toBe(b.id)
    expect(left[0].setNo).toBe(1)
  })

  it('updates a set', async () => {
    const a = await addSet(db, 'p', '2026-11-01', 'bench', 60, 10)
    await updateSet(db, a.id, { weightKg: 65, reps: 9 })
    expect((await listSets(db, 'p', '2026-11-01'))[0]).toMatchObject({ weightKg: 65, reps: 9, setNo: 1 })
  })

  it('lastTime returns the previous workout sets for the exercise', async () => {
    await addSet(db, 'p', '2026-10-29', 'bench', 50, 10)
    await addSet(db, 'p', '2026-10-31', 'bench', 55, 10)
    await addSet(db, 'p', '2026-10-31', 'bench', 57, 8)
    await addSet(db, 'p', '2026-10-31', 'squat', 90, 5)
    await addSet(db, 'q', '2026-10-31', 'bench', 99, 1)
    await addSet(db, 'p', '2026-11-01', 'bench', 60, 10)
    const last = await lastTime(db, 'p', 'bench', '2026-11-01')
    expect(last?.map((s) => s.weightKg)).toEqual([55, 57])
    expect(await lastTime(db, 'p', 'bench', '2026-10-29')).toBeNull()
  })

  it('daysWithWorkouts returns days with sets or cardio in that month', async () => {
    await addSet(db, 'p', '2026-11-03', 'bench', 60, 10)
    await addCardio(db, 'p', '2026-11-10', 'run', { minutes: 20 })
    await addSet(db, 'p', '2026-12-01', 'bench', 60, 10)
    await addSet(db, 'q', '2026-11-04', 'bench', 60, 10)
    expect(await daysWithWorkouts(db, 'p', 2026, 11)).toEqual(new Set([3, 10]))
  })

  it('saves cardio with only minutes, and rejects empty cardio', async () => {
    const c = await addCardio(db, 'p', '2026-11-01', 'run', { minutes: 30 })
    expect(c.minutes).toBe(30)
    expect(await listCardio(db, 'p', '2026-11-01')).toHaveLength(1)
    await expect(addCardio(db, 'p', '2026-11-01', 'run', {})).rejects.toThrow()
    await updateCardio(db, c.id, { km: 5 })
    expect((await listCardio(db, 'p', '2026-11-01'))[0]).toMatchObject({ minutes: 30, km: 5 })
    await deleteCardio(db, c.id)
    expect(await listCardio(db, 'p', '2026-11-01')).toHaveLength(0)
  })

  it('honours a spoken set number: clamps gaps, inserts and shifts, accepts the automatic one', async () => {
    await addSet(db, 'p', '2026-11-01', 'bench', 60, 10)
    const clamped = await addSet(db, 'p', '2026-11-01', 'bench', 61, 10, 3)
    expect(clamped.setNo).toBe(2)
    const same = await addSet(db, 'p', '2026-11-01', 'bench', 62, 10, 3)
    expect(same.setNo).toBe(3)
    const first = await addSet(db, 'p', '2026-11-01', 'bench', 59, 10, 1)
    expect(first.setNo).toBe(1)
    const rows = await listSets(db, 'p', '2026-11-01')
    expect(rows.map((r) => [r.setNo, r.weightKg])).toEqual([[1, 59], [2, 60], [3, 61], [4, 62]])
    const bad = await addSet(db, 'p', '2026-11-01', 'bench', 70, 5, 0)
    expect(bad.setNo).toBe(5)
  })

  it('listSets orders by exercise then set number', async () => {
    await addSet(db, 'p', '2026-11-01', 'squat', 80, 5)
    await addSet(db, 'p', '2026-11-01', 'bench', 60, 10)
    await addSet(db, 'p', '2026-11-01', 'squat', 85, 5)
    await addSet(db, 'p', '2026-11-01', 'bench', 62, 8)
    await addSet(db, 'p', '2026-11-01', 'bench', 58, 12, 1)
    const rows = await listSets(db, 'p', '2026-11-01')
    expect(rows.map((r) => [r.exerciseId, r.setNo, r.weightKg])).toEqual([
      ['bench', 1, 58], ['bench', 2, 60], ['bench', 3, 62], ['squat', 1, 80], ['squat', 2, 85],
    ])
  })
})

describe('progress queries', () => {
  it('setsForExercise is per profile and exercise, ordered by date then set', async () => {
    await addSet(db, 'p', '2026-11-03', 'bench', 70, 5)
    await addSet(db, 'p', '2026-11-01', 'bench', 60, 10)
    await addSet(db, 'p', '2026-11-01', 'bench', 60, 8)
    await addSet(db, 'p', '2026-11-01', 'squat', 90, 5)
    await addSet(db, 'q', '2026-11-01', 'bench', 20, 5)
    const rows = await setsForExercise(db, 'p', 'bench')
    expect(rows.map((s) => [s.date, s.setNo, s.weightKg])).toEqual([
      ['2026-11-01', 1, 60],
      ['2026-11-01', 2, 60],
      ['2026-11-03', 1, 70],
    ])
  })

  it('cardioForExercise and lastTrainedExerciseId', async () => {
    expect(await lastTrainedExerciseId(db, 'p')).toBeNull()
    await addSet(db, 'p', '2026-11-01', 'bench', 60, 10)
    await addCardio(db, 'p', '2026-11-04', 'run', { minutes: 20 })
    await addCardio(db, 'q', '2026-11-09', 'bike', { minutes: 20 })
    expect((await cardioForExercise(db, 'p', 'run')).map((c) => c.minutes)).toEqual([20])
    expect(await cardioForExercise(db, 'p', 'bike')).toEqual([])
    expect(await lastTrainedExerciseId(db, 'p')).toBe('run')
    await addSet(db, 'p', '2026-11-05', 'squat', 80, 5)
    expect(await lastTrainedExerciseId(db, 'p')).toBe('squat')
  })
})

describe('set extras', () => {
  it('stores warm-up, RPE, note and session id, and drops invalid extras', async () => {
    const a = await addSet(db, 'p', '2026-01-01', 'x', 50, 5, undefined, { warmup: true, rpe: 8, note: '  felt easy ', sessionId: 's1' })
    expect(a).toMatchObject({ warmup: true, rpe: 8, note: 'felt easy', sessionId: 's1' })
    const b = await addSet(db, 'p', '2026-01-01', 'x', 60, 5, undefined, { warmup: false, rpe: 11, note: '   ' })
    expect(b.warmup).toBeUndefined()
    expect(b.rpe).toBeUndefined()
    expect(b.note).toBeUndefined()
    expect('sessionId' in b).toBe(false)
  })
})

it('a saved walk keeps every stretch separate and up to 2000 points', async () => {
  const db = new GymDb(`t-route-${Date.now()}`)
  const a = Array.from({ length: 1500 }, (_, i) => [19 + i * 1e-5, 72] as [number, number])
  const b = Array.from({ length: 1500 }, (_, i) => [19.1 + i * 1e-5, 72.1] as [number, number])
  const e = await addCardio(db, 'p', '2026-12-14', 'cardio-walking', { km: 3 }, [a, b])
  expect(e.routeSegments).toHaveLength(2)
  const n = e.routeSegments!.flat().length
  expect(n).toBeLessThanOrEqual(2000)
  expect(n).toBeGreaterThan(1000)
  expect(e.routeSegments![0][0]).toEqual([19, 72])
  expect(e.route!.length).toBeLessThanOrEqual(200)
  expect((await db.cardio.get(e.id))!.routeSegments).toHaveLength(2)
  const none = await addCardio(db, 'p', '2026-12-14', 'cardio-walking', { km: 1 }, [[[1, 1]]])
  expect(none.routeSegments).toBeUndefined()
})
