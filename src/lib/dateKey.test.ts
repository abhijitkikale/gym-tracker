import { toDateKey } from './dateKey'

test('toDateKey uses the local date', () => {
  expect(toDateKey(new Date(2026, 10, 1, 23, 55))).toBe('2026-11-01')
  expect(toDateKey(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05')
})
