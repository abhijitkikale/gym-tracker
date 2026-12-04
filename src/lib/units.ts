export type LengthUnit = 'cm' | 'in'
export type WeightUnit = 'kg' | 'lb'

const CM_PER_IN = 2.54
const KG_PER_LB = 0.45359237

// Round to 1 decimal; Number.EPSILON nudges values like 1.05 that sit just below the midpoint.
const round1 = (n: number): number => Math.round((n + Number.EPSILON) * 10) / 10

export const cmToDisplay = (cm: number, u: LengthUnit): number =>
  round1(u === 'in' ? cm / CM_PER_IN : cm)

export const displayToCm = (v: number, u: LengthUnit): number =>
  u === 'in' ? v * CM_PER_IN : v

export const kgToDisplay = (kg: number, u: WeightUnit): number =>
  round1(u === 'lb' ? kg / KG_PER_LB : kg)

export const displayToKg = (v: number, u: WeightUnit): number =>
  u === 'lb' ? v * KG_PER_LB : v
