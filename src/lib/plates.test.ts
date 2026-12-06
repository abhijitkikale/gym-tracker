import { PLATE_SETS, platesPerSide, progressionHint } from './plates'
import type { SetEntry } from '../db/types'

const { bar, plates } = PLATE_SETS.kg

test('100 kg on a 20 kg bar is 25 + 15 per side', () => {
  expect(platesPerSide(100, bar, plates)).toEqual({ plates: [25, 15], remainder: 0, belowBar: false })
})

test('62.5 kg needs 20 + 1.25 per side', () => {
  expect(platesPerSide(62.5, bar, plates).plates).toEqual([20, 1.25])
})

test('the bar alone needs no plates and a weight below the bar is flagged', () => {
  expect(platesPerSide(20, bar, plates)).toEqual({ plates: [], remainder: 0, belowBar: false })
  expect(platesPerSide(15, bar, plates).belowBar).toBe(true)
})

test('an unreachable weight reports the remainder', () => {
  expect(platesPerSide(21, bar, plates).remainder).toBe(1)
})

test('pounds use the 45 lb bar', () => {
  expect(platesPerSide(135, PLATE_SETS.lb.bar, PLATE_SETS.lb.plates).plates).toEqual([45])
})

const set = (weightKg: number, reps: number, warmup = false): SetEntry => ({ id: `${weightKg}${reps}${warmup}`, profileId: 'p', date: 'd', exerciseId: 'x', setNo: 1, weightKg, reps, ...(warmup ? { warmup } : {}) })

test('progressionHint suggests +2.5 kg when every set hit the top of the range', () => {
  expect(progressionHint([set(60, 8), set(60, 8), set(60, 8)], { sets: 3, repsMax: 8 }, 'kg')).toBe(
    'You reached 8 reps on every set last time. Try 62.5 kg.',
  )
})

test('progressionHint is null with a short set, too few sets, no history, or only warm-ups', () => {
  expect(progressionHint([set(60, 8), set(60, 7), set(60, 8)], { sets: 3, repsMax: 8 }, 'kg')).toBeNull()
  expect(progressionHint([set(60, 8)], { sets: 3, repsMax: 8 }, 'kg')).toBeNull()
  expect(progressionHint(null, { sets: 3, repsMax: 8 }, 'kg')).toBeNull()
  expect(progressionHint([set(20, 12, true)], { sets: 1, repsMax: 8 }, 'kg')).toBeNull()
})
