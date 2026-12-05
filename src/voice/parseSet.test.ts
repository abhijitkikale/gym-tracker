import { describe, it, expect } from 'vitest'
import { parseSet, parseSetHint } from './parseSet'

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

  it('accepts unit and rep word variants', () => {
    expect(parseSet('60 kilo 10 rep', 'kg')).toEqual({ weightKg: 60, reps: 10 })
    expect(parseSet('60 kgs 10 times', 'kg')).toEqual({ weightKg: 60, reps: 10 })
    expect(parseSet('sixty kilograms ten repetitions', 'kg')).toEqual({ weightKg: 60, reps: 10 })
    expect(parseSet('60kg 10reps', 'kg')).toEqual({ weightKg: 60, reps: 10 })
    expect(parseSet('135 lbs 8 reps', 'kg')?.weightKg).toBeCloseTo(61.235, 3)
    expect(parseSet('135 lb 8 rep', 'kg')?.weightKg).toBeCloseTo(61.235, 3)
  })
  it('accepts joiner words before the reps count', () => {
    expect(parseSet('20 kg for 12', 'kg')).toEqual({ weightKg: 20, reps: 12 })
    expect(parseSet('60 kilos x 10', 'kg')).toEqual({ weightKg: 60, reps: 10 })
    expect(parseSet('sixty kilos into ten', 'kg')).toEqual({ weightKg: 60, reps: 10 })
    expect(parseSet('60 kilos by 10', 'kg')).toEqual({ weightKg: 60, reps: 10 })
    expect(parseSet('at 60 kilos for 10 reps', 'kg')).toEqual({ weightKg: 60, reps: 10 })
    expect(parseSet('60 kilos and 10 reps', 'kg')).toEqual({ weightKg: 60, reps: 10 })
    expect(parseSet('10 x 60 kilos', 'kg')).toEqual({ weightKg: 60, reps: 10 })
  })
  it('accepts reversed order', () => {
    expect(parseSet('10 reps at 60 kilos', 'kg')).toEqual({ weightKg: 60, reps: 10 })
    expect(parseSet('ten reps sixty kilos', 'kg')).toEqual({ weightKg: 60, reps: 10 })
  })
  it('accepts compound number words and decimals', () => {
    expect(parseSet('sixty five kilos ten reps', 'kg')?.weightKg).toBe(65)
    expect(parseSet('one twenty kilos eight reps', 'kg')?.weightKg).toBe(120)
    expect(parseSet('one twenty five kg 8 reps', 'kg')?.weightKg).toBe(125)
    expect(parseSet('sixty two point five kilos ten reps', 'kg')?.weightKg).toBe(62.5)
    expect(parseSet('62 point 5 kilos 10 reps', 'kg')?.weightKg).toBe(62.5)
    expect(parseSet('62.5 kilos 10 reps', 'kg')?.weightKg).toBe(62.5)
  })
  it('accepts set number variants', () => {
    expect(parseSet('set one sixty kilos ten reps', 'kg')).toEqual({ setNo: 1, weightKg: 60, reps: 10 })
    expect(parseSet('1st set 60 kg 10', 'kg')).toBeNull()
    expect(parseSet('1st set 60 kg for 10', 'kg')).toEqual({ setNo: 1, weightKg: 60, reps: 10 })
    expect(parseSet('set number two 60 kilos 10 reps', 'kg')).toEqual({ setNo: 2, weightKg: 60, reps: 10 })
  })
  it('splits numbers that speech-to-text merged with words', () => {
    expect(parseSet('sixty kilos10 reps', 'kg')).toEqual({ weightKg: 60, reps: 10 })
    expect(parseSet('60kilos10reps', 'kg')).toEqual({ weightKg: 60, reps: 10 })
    expect(parseSet('sixty10 kilos 8 reps', 'kg')).toBeNull()
  })
  it('never guesses when a unit word or reps marker is missing', () => {
    expect(parseSet('60 10', 'kg')).toBeNull()
    expect(parseSet('60 kilos 10', 'kg')).toBeNull()
    expect(parseSet('60 10 reps', 'kg')).toBeNull()
  })
})

describe('parseSetHint', () => {
  it('prefills only what is clear', () => {
    expect(parseSetHint('60 10', 'kg')).toEqual({})
    expect(parseSetHint('60 kilos 10', 'kg')).toEqual({ weightKg: 60, reps: 10 })
    expect(parseSetHint('60 10 reps', 'kg')).toEqual({ reps: 10 })
    expect(parseSetHint('sixty kilos', 'kg')).toEqual({ weightKg: 60 })
    expect(parseSetHint('blah blah', 'kg')).toEqual({})
    expect(parseSetHint(undefined as unknown as string, 'kg')).toEqual({})
  })
})
