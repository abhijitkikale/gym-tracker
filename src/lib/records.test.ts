import { estimate1RM, exerciseRecords, historyByDate } from './records'
import type { SetEntry } from '../db/types'

const set = (date: string, weightKg: number, reps: number, extra: Partial<SetEntry> = {}): SetEntry => ({
  id: `${date}-${weightKg}-${reps}`, profileId: 'p', date, exerciseId: 'x', setNo: 1, weightKg, reps, ...extra,
})

test('estimate1RM Epley and Brzycki for 100 kg x 5', () => {
  expect(estimate1RM(100, 5, 'epley')).toBeCloseTo(116.67, 1)
  expect(estimate1RM(100, 5, 'brzycki')).toBeCloseTo(112.5, 1)
})

test('estimate1RM returns null for unusable input', () => {
  expect(estimate1RM(100, 0, 'epley')).toBeNull()
  expect(estimate1RM(0, 5, 'epley')).toBeNull()
  expect(estimate1RM(100, 37, 'brzycki')).toBeNull()
  expect(estimate1RM(100, 1, 'epley')).toBe(100 * (1 + 1 / 30))
})

test('exerciseRecords is null with no sets', () => {
  expect(exerciseRecords([])).toBeNull()
})

test('exerciseRecords with a single set', () => {
  const r = exerciseRecords([set('2026-01-01', 60, 8)])!
  expect(r.bestSet).toMatchObject({ weightKg: 60, reps: 8 })
  expect(r.bestVolumeDay).toEqual({ date: '2026-01-01', volume: 480 })
  expect(r.best1RM!.value).toBeCloseTo(76, 0)
})

test('exerciseRecords picks the heaviest set (more reps wins a tie) and the biggest day, ignoring warm-ups', () => {
  const r = exerciseRecords([
    set('2026-01-01', 100, 3),
    set('2026-01-01', 100, 5, { id: 'b' }),
    set('2026-01-08', 60, 10),
    set('2026-01-08', 60, 10, { id: 'c' }),
    set('2026-01-08', 200, 1, { id: 'warm', warmup: true }),
  ])!
  expect(r.bestSet).toMatchObject({ weightKg: 100, reps: 5 })
  expect(r.bestVolumeDay).toEqual({ date: '2026-01-08', volume: 1200 })
})

test('historyByDate lists newest date first with its sets', () => {
  const h = historyByDate([set('2026-01-01', 50, 5), set('2026-01-08', 55, 5)])
  expect(h.map((d) => d.date)).toEqual(['2026-01-08', '2026-01-01'])
  expect(h[0].sets.length).toBe(1)
})
