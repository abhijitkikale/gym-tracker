import { e1rmSeries, latestPRs, muscleSets, prEvents, rangeStart, setsCsv, tiles, toCsv, volumeSeries, weeklyReport } from './analytics'
import type { CardioEntry, Exercise, SetEntry } from '../db/types'
import type { LibraryExercise } from '../data/libraryTypes'

let id = 0
const set = (exerciseId: string, date: string, weightKg: number, reps: number, extra: Partial<SetEntry> = {}): SetEntry => ({
  id: String(id++), profileId: 'p', date, exerciseId, setNo: 1, weightKg, reps, ...extra,
})
const cardio = (date: string, minutes?: number, km?: number): CardioEntry => ({ id: String(id++), profileId: 'p', date, exerciseId: 'c', minutes, km })
const TODAY = '2026-12-09' // Wednesday

test('rangeStart counts today as the last day', () => {
  expect(rangeStart('7d', TODAY)).toBe('2026-12-03')
  expect(rangeStart('all', TODAY)).toBe('')
})

test('tiles count workout days, volume and records in the range and ignore warm-ups', () => {
  const sets = [
    set('a', '2026-11-01', 100, 5),
    set('a', '2026-12-08', 105, 5),
    set('a', '2026-12-08', 20, 10, { warmup: true }),
  ]
  const t = tiles(sets, [cardio('2026-12-09', 20)], '7d', TODAY)
  expect(t.workouts).toBe(2)
  expect(t.volumeKg).toBe(525)
  expect(t.records).toBe(2)
  expect(tiles(sets, [], 'all', TODAY).workouts).toBe(2)
  expect(tiles([], [], '30d', TODAY)).toEqual({ workouts: 0, volumeKg: 0, records: 0 })
})

test('prEvents treat the first day as a baseline and list newest first', () => {
  const sets = [set('a', '2026-01-01', 100, 5), set('a', '2026-01-08', 110, 5), set('a', '2026-01-15', 100, 5)]
  const ev = prEvents(sets)
  expect(ev.map((e) => `${e.date}:${e.kind}`).sort()).toEqual(['2026-01-08:1rm', '2026-01-08:weight'])
  expect(latestPRs(sets, 1).length).toBe(1)
  expect(prEvents([])).toEqual([])
})

test('volumeSeries groups by week (Monday) and by month', () => {
  const sets = [set('a', '2026-12-07', 100, 5), set('a', '2026-12-09', 100, 5), set('a', '2026-12-01', 50, 10)]
  expect(volumeSeries(sets, 'all', TODAY, 'week')).toEqual([
    { date: '2026-11-30', value: 500 },
    { date: '2026-12-07', value: 1000 },
  ])
  expect(volumeSeries(sets, 'all', TODAY, 'month')).toEqual([{ date: '2026-12', value: 1500 }])
  expect(volumeSeries([], '7d', TODAY, 'week')).toEqual([])
})

test('e1rmSeries gives the best estimate per day for one exercise', () => {
  const sets = [set('a', '2026-12-01', 100, 5), set('a', '2026-12-01', 90, 10), set('b', '2026-12-01', 200, 1)]
  const s = e1rmSeries(sets, 'a', 'epley', 'all', TODAY)
  expect(s.length).toBe(1)
  expect(s[0].value).toBeCloseTo(120, 0) // 90 x 10 beats 100 x 5
  expect(e1rmSeries([], 'a', 'epley', 'all', TODAY)).toEqual([])
})

test('muscleSets counts primary as 1 and secondary as 0.5, with a group fallback for custom exercises', () => {
  const lib: LibraryExercise[] = [{ libId: 'lib:b', name: 'Bench', group: 'chest', equipment: 'barbell', category: 'strength', level: 'beginner', primary: ['chest'], secondary: ['triceps'], steps: ['x'], tips: [], mistakes: [], aliases: [], riskTags: [] }]
  const ex: Exercise[] = [
    { id: 'b', profileId: 'shared', name: 'Bench', group: 'chest', custom: false, libId: 'lib:b' },
    { id: 'm', profileId: 'shared', name: 'Mine', group: 'back', custom: true },
  ]
  const r = muscleSets([set('b', TODAY, 50, 5), set('b', TODAY, 50, 5), set('m', TODAY, 20, 5)], ex, lib, '7d', TODAY)
  expect(r).toEqual({ chest: 2, triceps: 1, lats: 1 })
})

test('weeklyReport summarises the calendar week and compares with the previous one', () => {
  const sets = [set('a', '2026-12-07', 100, 5), set('a', '2026-12-09', 110, 5), set('a', '2026-12-01', 50, 10)]
  const r = weeklyReport(sets, [cardio('2026-12-08', 30, 3.5)], TODAY)
  expect(r).toMatchObject({ weekStart: '2026-12-07', workouts: 3, sets: 2, volumeKg: 1050, previousVolumeKg: 500, cardioMinutes: 30, cardioKm: 3.5 })
})

test('toCsv quotes commas, quotes and newlines and neutralises formulas', () => {
  expect(toCsv([['a,b', 'say "hi"', 'x\ny', '=SUM(A1)', 5, undefined]])).toBe('"a,b","say ""hi""","x\ny",\'=SUM(A1),5,')
})

test('setsCsv has a header and one row per set', () => {
  const ex: Exercise[] = [{ id: 'a', profileId: 'shared', name: 'Squat', group: 'legs', custom: false }]
  const csv = setsCsv([set('a', '2026-12-01', 100, 5, { rpe: 8, note: 'ok' })], ex).split('\r\n')
  expect(csv[0]).toBe('date,exercise,set,weight_kg,reps,warmup,rpe,note')
  expect(csv[1]).toBe('2026-12-01,Squat,1,100,5,,8,ok')
})
