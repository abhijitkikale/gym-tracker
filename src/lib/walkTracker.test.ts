import { addFix, breakSegment, emptyTrack, formatDuration, formatPace, haversine, routeToPolylines, sampleRoute, type Track } from './walkTracker'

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
