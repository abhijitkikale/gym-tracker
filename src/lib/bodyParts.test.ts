import { BODY_PARTS, goalStatus } from './bodyParts'

test('has 14 parts', () => {
  expect(BODY_PARTS).toHaveLength(14)
})

test('goalStatus', () => {
  expect(goalStatus(101, 100, 1)).toBe('within')
  expect(goalStatus(101.01, 100, 1)).toBe('outside')
  expect(goalStatus(99, 100, 1)).toBe('within')
  expect(goalStatus(95, null, 1)).toBe('none')
  expect(goalStatus(null, 100, 1)).toBe('none')
})
