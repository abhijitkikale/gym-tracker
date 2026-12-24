import { expect, test } from 'vitest'
import type { SetEntry } from '../db/types'
import { awards, bests } from './awards'

const set = (date: string, weightKg: number, reps = 5): SetEntry => ({ id: date + weightKg, profileId: 'p', date, exerciseId: 'e', setNo: 1, weightKg, reps })

test('medals follow what was logged, and the best set is kept per exercise', () => {
  const none = awards([], [])
  expect(none.filter((a) => a.earned).map((a) => a.id)).toEqual(['firstStep'])
  expect(awards([], [], { routines: 1, meals: 1 }).filter((a) => a.earned).map((a) => a.id)).toEqual(['firstStep', 'firstRoutine', 'food1'])
  const sets = [set('2026-12-01', 100, 10), set('2026-12-08', 110)]
  const got = awards(sets, []).filter((a) => a.earned).map((a) => a.id)
  expect(got).toEqual(['firstStep', 'firstWorkout', 'firstRecord', 'tonne1'])
  expect(bests(sets, [])[0]).toMatchObject({ weightKg: 110, reps: 5 })
})
