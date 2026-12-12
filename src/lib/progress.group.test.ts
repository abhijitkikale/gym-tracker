import { describe, expect, test } from 'vitest'
import type { SetEntry } from '../db/types'
import { groupStats, weeklyGroupVolume } from './progress'

const set = (date: string, exerciseId: string, weightKg: number, reps: number, warmup = false): SetEntry =>
  ({ id: `${date}${exerciseId}${weightKg}${reps}`, profileId: 'p', date, exerciseId, setNo: 1, weightKg, reps, warmup }) as SetEntry
const groupOf = (id: string) => ({ bench: 'chest', squat: 'legs' })[id]

describe('groupStats', () => {
  const sets = [
    set('2026-12-10', 'bench', 50, 10),
    set('2026-12-10', 'bench', 20, 10, true),
    set('2026-12-11', 'bench', 60, 5),
    set('2026-11-20', 'bench', 40, 10),
    set('2026-12-09', 'squat', 100, 5),
    set('2026-12-09', 'other', 100, 5),
  ]
  const [chest, legs, back] = groupStats(sets, groupOf, ['chest', 'legs', 'back'], '2026-12-12', 14)
  test('totals working sets only, per group', () => {
    expect(chest).toMatchObject({ sets: 2, volumeKg: 800, days: 2, lastDate: '2026-12-11' })
    expect(legs).toMatchObject({ sets: 1, volumeKg: 500 })
  })
  test('compares with the period before and handles untrained groups', () => {
    expect(chest.prevVolumeKg).toBe(400)
    expect(chest.changePct).toBe(100)
    expect(legs.changePct).toBeNull()
    expect(back).toMatchObject({ sets: 0, volumeKg: 0, lastDate: null })
  })
})

test('weeklyGroupVolume buckets the last weeks, oldest first', () => {
  const pts = weeklyGroupVolume([set('2026-12-10', 'bench', 50, 10), set('2026-12-01', 'bench', 40, 10)], groupOf, 'chest', '2026-12-12', 2)
  expect(pts).toEqual([
    { date: '2026-12-05', value: 400 },
    { date: '2026-12-12', value: 500 },
  ])
})
