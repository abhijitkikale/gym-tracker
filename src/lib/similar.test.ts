import { expect, it } from 'vitest'
import { findSimilar } from './similar'
import { loadLibrary } from './library'

it('finds the library version of a typed name', async () => {
  const lib = await loadLibrary()
  expect(findSimilar('bench press barbell', lib).some((e) => /bench press/i.test(e.name))).toBe(true)
  expect(findSimilar('DB incline press', lib).length).toBeGreaterThan(0)
  expect(findSimilar('zzzz qqqq', lib)).toEqual([])
  expect(findSimilar('ab', lib)).toEqual([])
})
