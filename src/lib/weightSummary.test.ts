import { addDays, deltaTone, summariseWeight } from './weightSummary'

const R = (date: string, value: number) => ({ date, value })

test('addDays works across month and year ends', () => {
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
})

test('empty readings give an empty summary', () => {
  const s = summariseWeight([], '2026-05-10', 30)
  expect(s.latest).toBeNull()
  expect(s.series).toEqual([])
  expect(s.deltaPrev).toBeNull()
  expect(s.min).toBeNull()
})

test('latest, daysAgo and deltas against previous, 7 and 30 days', () => {
  const rows = [R('2026-04-05', 84), R('2026-04-30', 82), R('2026-05-02', 81), R('2026-05-08', 80.5), R('2026-05-10', 80)]
  const s = summariseWeight(rows, '2026-05-10', 30)
  expect(s.latest).toEqual({ date: '2026-05-10', value: 80, daysAgo: 0 })
  expect(s.deltaPrev).toBeCloseTo(-0.5)
  // baseline for 7 days: latest reading on or before 2026-05-03 -> 81 (05-02)
  expect(s.delta7).toBeCloseTo(-1)
  // baseline for 30 days: on or before 2026-04-10 -> 84
  expect(s.delta30).toBeCloseTo(-4)
})

test('deltas are null when there is no old enough reading', () => {
  const s = summariseWeight([R('2026-05-09', 80), R('2026-05-10', 79)], '2026-05-10', 30)
  expect(s.deltaPrev).toBeCloseTo(-1)
  expect(s.delta7).toBeNull()
  expect(s.delta30).toBeNull()
})

test('single reading has no deltas; daysAgo counts from today', () => {
  const s = summariseWeight([R('2026-05-07', 80)], '2026-05-10', 30)
  expect(s.latest?.daysAgo).toBe(3)
  expect(s.deltaPrev).toBeNull()
})

test('series is limited by range and sorted oldest first, last reading per day wins', () => {
  const rows = [R('2026-05-10', 80), R('2026-05-04', 82), R('2026-05-03', 83), R('2026-05-04', 81.5), R('2026-02-20', 90)]
  const seven = summariseWeight(rows, '2026-05-10', 7)
  // 7-day window covers 05-04 .. 05-10
  expect(seven.series.map((p) => p.date)).toEqual(['2026-05-04', '2026-05-10'])
  expect(seven.series[0].value).toBe(81.5)
  expect(seven.min).toBe(80)
  expect(seven.max).toBe(81.5)
  const ninety = summariseWeight(rows, '2026-05-10', 90)
  expect(ninety.series.map((p) => p.date)).toEqual(['2026-02-20', '2026-05-03', '2026-05-04', '2026-05-10'])
})

test('future readings are ignored for latest and series', () => {
  const s = summariseWeight([R('2026-05-10', 80), R('2026-05-12', 70)], '2026-05-10', 30)
  expect(s.latest?.value).toBe(80)
  expect(s.series).toHaveLength(1)
})

test('deltaTone: neutral without goal, green toward goal, red away, flat when tiny', () => {
  expect(deltaTone(-1, 80, null)).toBe('neutral')
  expect(deltaTone(-1, 80, 75)).toBe('good')
  expect(deltaTone(1, 80, 75)).toBe('bad')
  expect(deltaTone(1, 70, 75)).toBe('good')
  expect(deltaTone(-1, 70, 75)).toBe('bad')
  expect(deltaTone(0.04, 80, 75)).toBe('flat')
  expect(deltaTone(0, 80, null)).toBe('flat')
  expect(deltaTone(1, 75, 75)).toBe('neutral')
})
