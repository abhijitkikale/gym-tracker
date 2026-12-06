import { newRecords, routineItemsFromSets, volumeKg } from './summary'
import type { Exercise, SetEntry } from '../db/types'

const set = (exerciseId: string, date: string, weightKg: number, reps: number, extra: Partial<SetEntry> = {}): SetEntry => ({
  id: `${exerciseId}${date}${weightKg}${reps}${Math.random()}`, profileId: 'p', date, exerciseId, setNo: 1, weightKg, reps, ...extra,
})

test('volumeKg sums weight times reps and ignores warm-ups', () => {
  expect(volumeKg([set('a', 'd', 50, 10), set('a', 'd', 60, 5), set('a', 'd', 20, 10, { warmup: true })])).toBe(800)
  expect(volumeKg([])).toBe(0)
})

test('newRecords reports a heavier weight and a better estimated 1RM against earlier sets', () => {
  const r = newRecords([set('a', 'd2', 105, 5)], [set('a', 'd1', 100, 5)])
  expect(r.map((x) => x.kind).sort()).toEqual(['1rm', 'weight'])
  expect(r.every((x) => x.exerciseId === 'a')).toBe(true)
})

test('newRecords is empty on the first time an exercise is done, for equal results, and for warm-ups', () => {
  expect(newRecords([set('a', 'd2', 100, 5)], [])).toEqual([])
  expect(newRecords([set('a', 'd2', 100, 5)], [set('a', 'd1', 100, 5)])).toEqual([])
  expect(newRecords([set('a', 'd2', 200, 1, { warmup: true })], [set('a', 'd1', 100, 5)])).toEqual([])
})

test('newRecords reports a better 1RM without a heavier weight', () => {
  const r = newRecords([set('a', 'd2', 100, 8)], [set('a', 'd1', 100, 5)])
  expect(r.map((x) => x.kind)).toEqual(['1rm'])
})

test('routineItemsFromSets builds sets and a rep range per exercise in first-use order', () => {
  const ex: Exercise[] = [
    { id: 'a', profileId: 'shared', name: 'Squat', group: 'legs', custom: false, libId: 'lib:squat' },
    { id: 'b', profileId: 'shared', name: 'My move', group: 'back', custom: true },
  ]
  const items = routineItemsFromSets(
    [set('b', 'd', 20, 12), set('a', 'd', 100, 5), set('a', 'd', 100, 8), set('a', 'd', 40, 10, { warmup: true })],
    ex,
  )
  expect(items.map((i) => i.name)).toEqual(['My move', 'Squat'])
  expect(items[1]).toMatchObject({ libId: 'lib:squat', sets: 2, repsMin: 5, repsMax: 8 })
  expect(items[0].exerciseId).toBe('b')
})
