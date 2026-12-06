import { addDays, nextRoutine, weekRow, weeksInARow } from './weekStats'
import type { Routine, Session } from '../db/types'

const D = (...d: string[]) => new Set(d)

test('addDays crosses month and year boundaries', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
})

test('weekRow starts on Monday, flags trained days and today', () => {
  const row = weekRow(D('2026-12-07', '2026-12-09'), '2026-12-09') // Wed 9 Dec 2026
  expect(row.map((d) => d.label).join('')).toBe('MTWTFSS')
  expect(row[0].date).toBe('2026-12-07')
  expect(row.map((d) => d.trained)).toEqual([true, false, true, false, false, false, false])
  expect(row.find((d) => d.isToday)!.date).toBe('2026-12-09')
})

test('weeksInARow is 0 with no workouts', () => {
  expect(weeksInARow(D(), '2026-12-09')).toBe(0)
})

test('weeksInARow counts consecutive weeks and keeps a streak while this week is still empty', () => {
  const dates = D('2026-11-24', '2026-12-01') // two earlier weeks, nothing yet this week
  expect(weeksInARow(dates, '2026-12-09')).toBe(2)
  expect(weeksInARow(D('2026-11-24', '2026-12-01', '2026-12-08'), '2026-12-09')).toBe(3)
})

test('weeksInARow resets after a week with no workouts', () => {
  expect(weeksInARow(D('2026-11-10', '2026-12-08'), '2026-12-09')).toBe(1)
  expect(weeksInARow(D('2026-11-10'), '2026-12-09')).toBe(0)
})

test('weeksInARow works across a year boundary and respects a weekly target', () => {
  const dates = D('2026-12-22', '2026-12-29', '2027-01-05')
  expect(weeksInARow(dates, '2027-01-06')).toBe(3)
  expect(weeksInARow(dates, '2027-01-06', 2)).toBe(0)
})

const routine = (id: string): Routine => ({ id, profileId: 'p', name: id, items: [], createdAt: id, updatedAt: id })
const session = (routineId: string | undefined, startedAt: string): Session => ({ id: startedAt, profileId: 'p', date: startedAt.slice(0, 10), startedAt, routineId })

test('nextRoutine picks the first routine, then the one after the last used, wrapping around', () => {
  const rs = [routine('a'), routine('b'), routine('c')]
  expect(nextRoutine([], [])).toBeUndefined()
  expect(nextRoutine(rs, [])!.id).toBe('a')
  expect(nextRoutine(rs, [session('a', '2026-12-01T10:00:00Z')])!.id).toBe('b')
  expect(nextRoutine(rs, [session('c', '2026-12-02T10:00:00Z'), session('a', '2026-12-01T10:00:00Z')])!.id).toBe('a')
})

test('nextRoutine ignores a last-used routine that was deleted', () => {
  expect(nextRoutine([routine('a'), routine('b')], [session('gone', '2026-12-01T10:00:00Z')])!.id).toBe('a')
  expect(nextRoutine([routine('a')], [session(undefined, '2026-12-01T10:00:00Z')])!.id).toBe('a')
})
