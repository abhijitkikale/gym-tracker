import { describe, it, expect } from 'vitest'
import { parseSet } from './parseSet'

describe('parseSet', () => {
  it('parses digits with ordinal suffix', () => {
    expect(parseSet('1st set 60 kilos 10 reps', 'kg')).toEqual({ setNo: 1, weightKg: 60, reps: 10 })
  })
  it('parses words and ordinal words', () => {
    expect(parseSet('first set sixty kilos ten reps', 'kg')).toEqual({ setNo: 1, weightKg: 60, reps: 10 })
    expect(parseSet('second set 62.5 kg 8 reps', 'kg')).toEqual({ setNo: 2, weightKg: 62.5, reps: 8 })
  })
  it('parses "set N"', () => {
    expect(parseSet('set 3 sixty kilos twelve reps', 'kg')).toEqual({ setNo: 3, weightKg: 60, reps: 12 })
  })
  it('omits setNo when absent', () => {
    const r = parseSet('60 kg 8 reps', 'kg')
    expect(r).toEqual({ weightKg: 60, reps: 8 })
    expect(r).not.toHaveProperty('setNo')
  })
  it('parses decimals', () => {
    expect(parseSet('24.5 kilos 12 reps', 'kg')?.weightKg).toBe(24.5)
    expect(parseSet('twenty four point five kilos twelve reps', 'kg')?.weightKg).toBe(24.5)
  })
  it('converts pounds', () => {
    expect(parseSet('135 pounds 8 reps', 'lb')?.weightKg).toBeCloseTo(61.235, 3)
  })
  it('uses the unit argument when no unit word is spoken', () => {
    expect(parseSet('135 8 reps', 'lb')).toBeNull()
    expect(parseSet('set 2 60 10 reps', 'kg')).toBeNull()
    expect(parseSet('60 kills 10 reps', 'lb')).toBeNull()
    expect(parseSet('60 kilometres 10 reps', 'lb')).toBeNull()
    expect(parseSet('3 10 reps', 'kg')).toBeNull()
    expect(parseSet('60 70 10 reps', 'kg')).toBeNull()
    expect(parseSet('60 x 10', 'kg')).toBeNull()
  })
  it('explicit unit word wins over the unit argument', () => {
    expect(parseSet('100 kilos 5 reps', 'lb')).toEqual({ weightKg: 100, reps: 5 })
  })
  it('rejects incomplete or invalid phrases', () => {
    for (const t of ['ten reps', '60 kilos', '0 reps', '', 'hello world', '0 kilos 5 reps',
      '60 kilos 0 reps', '-5 kilos 5 reps', '1001 kilos 5 reps', '60 kilos 201 reps']) {
      expect(parseSet(t, 'kg')).toBeNull()
    }
  })
  it('never throws on odd input', () => {
    expect(() => parseSet(undefined as unknown as string, 'kg')).not.toThrow()
    expect(parseSet(undefined as unknown as string, 'kg')).toBeNull()
  })
})
