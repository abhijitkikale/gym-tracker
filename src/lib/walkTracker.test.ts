import { ACTIVE_WALK_KEY, addFix, addManualKm, breakSegment, capRoute, clearActive, emptyTrack, finishWalk, formatDuration, formatPace, haversine, loadActive, markHidden, newWalk, resumeWalk, routeToPolylines, sampleRoute, saveActive, walkAddFix, type Track } from './walkTracker'

// 0.001 degrees of latitude is about 111.2 m
const at = (dLat: number, accuracy = 10) => ({ lat: 12 + dLat, lon: 77, accuracy })

test('haversine matches known distances', () => {
  expect(haversine([0, 0], [0, 0])).toBe(0)
  expect(haversine([12, 77], [12.001, 77])).toBeCloseTo(111.2, 0)
  expect(haversine([0, 0], [0, 1])).toBeCloseTo(111195, -2)
})

test('filters low accuracy and jitter, sums real moves', () => {
  let t: Track = emptyTrack()
  t = addFix(t, at(0))
  t = addFix(t, at(0.01, 80)) // too inaccurate
  t = addFix(t, at(0.00001)) // about 1 m: jitter
  expect(t.distanceM).toBe(0)
  expect(t.segments[0]).toHaveLength(1)
  t = addFix(t, at(0.001))
  t = addFix(t, at(0.002))
  expect(t.distanceM).toBeCloseTo(222.4, 0)
})

test('a segment break drops the gap distance', () => {
  let t = addFix(emptyTrack(), at(0))
  t = addFix(t, at(0.001))
  const before = t.distanceM
  t = breakSegment(t)
  t = addFix(t, at(0.05)) // far away after the screen was off
  expect(t.distanceM).toBe(before)
  t = addFix(t, at(0.051))
  expect(t.distanceM).toBeCloseTo(before + 111.2, 0)
  expect(t.segments).toHaveLength(2)
})

test('formats duration and pace', () => {
  expect(formatDuration(3_725_000)).toBe('01:02:05')
  expect(formatDuration(-5)).toBe('00:00:00')
  expect(formatPace(30 * 60_000, 5)).toBe('6:00 /km')
  expect(formatPace(1000, 0)).toBe('--')
})

test('samples at most 200 points, keeps the ends, rounds to 5 decimals', () => {
  const seg: [number, number][] = Array.from({ length: 1000 }, (_, i) => [12 + i * 1e-6 + 1e-9, 77])
  const r = sampleRoute([seg])
  expect(r).toHaveLength(200)
  expect(r[0]).toEqual([12, 77])
  expect(r[199]).toEqual([12.001, 77])
  expect(sampleRoute([[[1.123456789, 2]]])).toEqual([[1.12346, 2]])
})

test('polylines fit inside the box', () => {
  const lines = routeToPolylines([[[12, 77], [12.001, 77.002]], [[12.002, 77.001]]], 200, 100, 8)
  expect(lines).toHaveLength(2)
  for (const n of lines.join(' ').split(/[ ,]/).map(Number)) {
    expect(n).toBeGreaterThanOrEqual(8)
    expect(n).toBeLessThanOrEqual(192)
  }
  expect(routeToPolylines([], 100, 100)).toEqual([])
})

describe('active walk persistence', () => {
  beforeEach(() => localStorage.clear())
  const fix = (lat: number) => ({ lat, lon: 77, accuracy: 8 })

  test('round trips and clears', () => {
    let w = newWalk('Running', 1000)
    w = walkAddFix(walkAddFix(w, fix(12), 2000), fix(12.001), 3000)
    saveActive(w)
    expect(loadActive()).toEqual(w)
    clearActive()
    expect(loadActive()).toBeNull()
  })

  test('corrupt or foreign storage is ignored', () => {
    localStorage.setItem(ACTIVE_WALK_KEY, '{nope')
    expect(loadActive()).toBeNull()
    localStorage.setItem(ACTIVE_WALK_KEY, JSON.stringify({ startedAt: 1, mode: 'Flying' }))
    expect(loadActive()).toBeNull()
  })

  test('a storage quota error does not throw', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    expect(() => saveActive(newWalk('Walking', 1))).not.toThrow()
    spy.mockRestore()
  })

  test('caps the stored route but keeps the ends', () => {
    const seg = Array.from({ length: 5000 }, (_, i) => [12 + i * 1e-5, 77] as [number, number])
    const out = capRoute([seg])
    expect(out[0].length).toBeLessThanOrEqual(1500)
    expect(out[0][0]).toEqual(seg[0])
    expect(out[0][out[0].length - 1]).toEqual(seg[4999])
  })

  test('a gap cuts the line without jump distance and keeps the original start', () => {
    let w = walkAddFix(walkAddFix(newWalk('Walking', 0), fix(12), 1000), fix(12.001), 2000)
    const before = w.distanceM
    w = markHidden(w, 3000)
    const { walk, gap } = resumeWalk(w, 303000)
    expect(gap).toEqual({ from: 3000, to: 303000 })
    const after = walkAddFix(walk, fix(12.05), 304000)
    expect(after.distanceM).toBe(before)
    expect(after.segments).toHaveLength(2)
    const done = finishWalk(after, 603000)
    expect(done.ms).toBe(603000)
    expect(done.gaps).toEqual({ count: 1, ms: 300000 })
  })

  test('after a killed page the gap starts at the last saved time; blips are ignored', () => {
    const w = walkAddFix(newWalk('Walking', 0), fix(12), 40000)
    expect(resumeWalk(w, 100000).gap).toEqual({ from: 40000, to: 100000 })
    expect(resumeWalk(markHidden(w, 50000), 51000).gap).toBeNull()
  })

  test('manual distance adds to the recorded distance', () => {
    let w = walkAddFix(walkAddFix(newWalk('Walking', 0), fix(12), 1), fix(12.001), 2)
    w = addManualKm(addManualKm(w, 1.2), -3)
    const done = finishWalk(w, 10)
    expect(done.manualKm).toBe(1.2)
    expect(done.km).toBeCloseTo(done.recordedKm + 1.2)
  })
})
