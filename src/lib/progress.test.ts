import type { SetEntry } from '../db/types'
import { addDays, bestSet, epley, lastDays, prDate, sinceDate, toCardioSessions, toSessions } from './progress'

const set = (date: string, setNo: number, weightKg: number, reps: number): SetEntry => ({
  id: `${date}-${setNo}`,
  profileId: 'p',
  date,
  exerciseId: 'e',
  setNo,
  weightKg,
  reps,
})

test('epley', () => {
  expect(epley(100, 1)).toBe(100)
  expect(epley(60, 10)).toBeCloseTo(80)
})

test('sessions group by date with top, volume and e1rm', () => {
  const s = toSessions([set('2026-11-02', 1, 60, 10), set('2026-11-01', 2, 50, 8), set('2026-11-02', 2, 70, 5), set('2026-11-01', 1, 50, 10)])
  expect(s.map((x) => x.date)).toEqual(['2026-11-01', '2026-11-02'])
  expect(s[0].sets.map((x) => x.setNo)).toEqual([1, 2])
  expect(s[1].topKg).toBe(70)
  expect(s[1].volumeKg).toBe(60 * 10 + 70 * 5)
  expect(s[1].e1rmKg).toBeCloseTo(Math.max(80, 70 * (1 + 5 / 30)))
})

test('bestSet prefers weight then reps; prDate is first to reach the top weight', () => {
  expect(bestSet([])).toBeUndefined()
  expect(bestSet([set('d', 1, 60, 10), set('d', 2, 60, 12), set('d', 3, 50, 20)])?.reps).toBe(12)
  const s = toSessions([set('2026-11-01', 1, 60, 5), set('2026-11-05', 1, 70, 5), set('2026-11-09', 1, 70, 8)])
  expect(prDate(s)).toBe('2026-11-05')
  expect(prDate([])).toBeNull()
})

test('cardio sessions sum per date; sinceDate filters', () => {
  const c = toCardioSessions([
    { id: '1', profileId: 'p', date: '2026-11-02', exerciseId: 'x', minutes: 10, km: 1 },
    { id: '2', profileId: 'p', date: '2026-11-02', exerciseId: 'x', minutes: 5 },
    { id: '3', profileId: 'p', date: '2026-11-01', exerciseId: 'x', km: 2 },
  ])
  expect(c).toEqual([
    { date: '2026-11-01', minutes: 0, km: 2 },
    { date: '2026-11-02', minutes: 15, km: 1 },
  ])
  expect(sinceDate(c, '2026-11-02')).toHaveLength(1)
  expect(sinceDate(c, null)).toHaveLength(2)
})

test('addDays and lastDays cross month boundaries', () => {
  expect(addDays('2026-11-01', -1)).toBe('2026-10-31')
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(lastDays('2026-11-02', 3)).toEqual(['2026-10-31', '2026-11-01', '2026-11-02'])
})
