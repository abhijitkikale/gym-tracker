import { DEFAULT_RANGES, mergeRanges, mgdlToMmol, mmolToMgdl, rangeStatus } from './ranges'

test('higher-is-better HDL', () => {
  expect(rangeStatus('hdl', 45)).toBe('in')
  expect(rangeStatus('hdl', 35)).toBe('out')
  expect(rangeStatus('hdl', 40)).toBe('in')
})

test('exclusive upper limit', () => {
  expect(rangeStatus('ldl', 100)).toBe('out')
  expect(rangeStatus('ldl', 99)).toBe('in')
  expect(rangeStatus('fasting', 99)).toBe('in')
  expect(rangeStatus('fasting', 100)).toBe('out')
  expect(rangeStatus('fasting', 69)).toBe('out')
})

test('unknown metric is in', () => {
  expect(rangeStatus('nope', 9999)).toBe('in')
})

test('mergeRanges overlays custom ranges', () => {
  const merged = mergeRanges({ ldl: { max: 130, maxExclusive: true } })
  expect(rangeStatus('ldl', 110, merged)).toBe('in')
  expect(rangeStatus('hdl', 35, merged)).toBe('out')
  expect(mergeRanges(undefined)).toEqual(DEFAULT_RANGES)
})

test('sugar conversion', () => {
  expect(mgdlToMmol(99)).toBe(5.5)
  expect(mmolToMgdl(5.5)).toBe(99.1)
})
