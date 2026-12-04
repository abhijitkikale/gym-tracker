import { describe, it, expect } from 'vitest'
import { parsePositive } from './validate'

describe('parsePositive', () => {
  it('accepts plain decimals', () => {
    expect(parsePositive('60', 500)).toBe(60)
    expect(parsePositive('24.5', 500)).toBe(24.5)
    expect(parsePositive(' 60 ', 500)).toBe(60)
    expect(parsePositive('500', 500)).toBe(500)
  })
  it.each(['', '   ', 'abc', '0', '0.0', '-5', '1e9', '501', '1,5', '.', '5.'])(
    'rejects %j',
    (v) => expect(parsePositive(v, 500)).toBeNull(),
  )
})
