import { describe, it, expect } from 'vitest'
import { wordsToNumber } from './numberWords'

describe('wordsToNumber', () => {
  it('converts simple words', () => {
    expect(wordsToNumber('sixty kilos')).toBe('60 kilos')
    expect(wordsToNumber('fifteen')).toBe('15')
    expect(wordsToNumber('zero')).toBe('0')
  })
  it('converts compounds', () => {
    expect(wordsToNumber('twenty four reps')).toBe('24 reps')
    expect(wordsToNumber('twenty-four reps')).toBe('24 reps')
    expect(wordsToNumber('one hundred and five kilos')).toBe('105 kilos')
    expect(wordsToNumber('two hundred')).toBe('200')
    expect(wordsToNumber('nine hundred ninety nine')).toBe('999')
  })
  it('converts decimals', () => {
    expect(wordsToNumber('twenty four point five kilos')).toBe('24.5 kilos')
    expect(wordsToNumber('sixty two point two five')).toBe('62.25')
  })
  it('keeps separate numbers separate and leaves other words', () => {
    expect(wordsToNumber('sixty kilos twelve reps')).toBe('60 kilos 12 reps')
    expect(wordsToNumber('set 3 sixty kilos')).toBe('set 3 60 kilos')
    expect(wordsToNumber('hello world')).toBe('hello world')
    expect(wordsToNumber('sixty twelve')).toBe('60 12')
  })
  it('is case-insensitive', () => {
    expect(wordsToNumber('Sixty Kilos')).toBe('60 Kilos')
  })
})
