import library from './library.json'
import type { LibraryExercise } from './libraryTypes'
import { DISCLAIMER, deriveRiskTags, flagsFor } from './precautions'

const ex = (name: string, equipment: string, primary: string[], category = 'strength', secondary: string[] = []) => ({
  name,
  equipment,
  category,
  primary,
  secondary,
})

test('deadlift is lumbar_load and heavy_axial', () => {
  const t = deriveRiskTags(ex('Barbell Deadlift', 'barbell', ['lower back']))
  expect(t).toContain('lumbar_load')
  expect(t).toContain('heavy_axial')
})

test('barbell back squat is knee_shear, heavy_axial and lumbar_load', () => {
  const t = deriveRiskTags(ex('Barbell Full Squat', 'barbell', ['quadriceps']))
  expect(t).toEqual(expect.arrayContaining(['knee_shear', 'heavy_axial', 'lumbar_load']))
})

test('overhead barbell press is overhead_shoulder', () => {
  expect(deriveRiskTags(ex('Barbell Overhead Press', 'barbell', ['shoulders']))).toContain('overhead_shoulder')
})

test('bench press is not lumbar_load', () => {
  expect(deriveRiskTags(ex('Barbell Bench Press', 'barbell', ['chest']))).not.toContain('lumbar_load')
})

test('jump squat is high_impact', () => {
  expect(deriveRiskTags(ex('Jump Squat', 'body only', ['quadriceps'], 'plyometrics'))).toContain('high_impact')
})

test('flagsFor returns only tags that clash with the injuries', () => {
  expect(flagsFor(['knee_shear'], ['knee'])).toEqual(['knee_shear'])
  expect(flagsFor(['knee_shear'], ['wrist'])).toEqual([])
})

test('DISCLAIMER is the exact approved text', () => {
  expect(DISCLAIMER).toBe(
    'General information, not medical advice. Check with a doctor or qualified trainer if you have an injury or condition.',
  )
})

test('at least 100 library entries have a risk tag', () => {
  const tagged = (library as LibraryExercise[]).filter((e) => e.riskTags.length > 0)
  expect(tagged.length).toBeGreaterThanOrEqual(100)
})
