import { describe, it, expect } from 'vitest'
import { cmToDisplay, displayToCm, kgToDisplay, displayToKg } from './units'

describe('units', () => {
  it('converts cm to inches', () => expect(cmToDisplay(100, 'in')).toBe(39.4))
  it('converts inches to cm', () => expect(displayToCm(39.4, 'in')).toBeCloseTo(100.076, 6))
  it('keeps cm as is', () => expect(cmToDisplay(100, 'cm')).toBe(100))
  it('keeps cm input as is', () => expect(displayToCm(100, 'cm')).toBe(100))
  it('converts kg to lb', () => expect(kgToDisplay(60, 'lb')).toBe(132.3))
  it('converts lb to kg', () => expect(displayToKg(135, 'lb')).toBeCloseTo(61.235, 3))
  it('keeps kg as is', () => {
    expect(kgToDisplay(60, 'kg')).toBe(60)
    expect(displayToKg(60, 'kg')).toBe(60)
  })
  it('lb round-trips every 2.5 lb step from 5 to 500', () => {
    for (let x = 5; x <= 500; x += 2.5) expect(kgToDisplay(displayToKg(x, 'lb'), 'lb')).toBe(x)
  })
  it('inches round-trip at 0.1 steps', () => {
    for (let i = 1; i <= 2000; i++) {
      const x = i / 10
      expect(cmToDisplay(displayToCm(x, 'in'), 'in')).toBe(x)
    }
  })
})
