import { needsWizard, recommendTemplate, validHeightCm, validWeightKg } from './wizard'

test('recommends by days, equipment and level', () => {
  expect(recommendTemplate({ equipment: ['home'] }).templateId).toBe('home-dumbbell-3')
  expect(recommendTemplate({ equipment: ['gym'], daysPerWeek: 2 }).templateId).toBe('full-body-3')
  expect(recommendTemplate({ equipment: ['gym'], daysPerWeek: 3, level: 'beginner' }).templateId).toBe('beginner-machines-3')
  expect(recommendTemplate({ equipment: ['gym'], daysPerWeek: 5, level: 'intermediate' }).templateId).toBe('upper-lower-4')
  expect(recommendTemplate({ equipment: ['gym'], daysPerWeek: 3, level: 'advanced' }).templateId).toBe('ppl-3')
  expect(recommendTemplate({}).templateId).toBeTruthy()
})
test('the wizard is only for new profiles with no data', () => {
  expect(needsWizard({}, false)).toBe(true)
  expect(needsWizard({}, true)).toBe(false)
  expect(needsWizard({ onboarded: true }, false)).toBe(false)
})
test('height and weight limits', () => {
  expect(validHeightCm(175)).toBe(true)
  expect(validHeightCm(0)).toBe(false)
  expect(validHeightCm(NaN)).toBe(false)
  expect(validWeightKg(80)).toBe(true)
  expect(validWeightKg(-5)).toBe(false)
})

import { ROUTINE_TEMPLATES } from '../data/routineTemplates'
import { recommendTemplates } from './wizard'

test('always offers three different plans that exist, including a cardio one', () => {
  for (const a of [{}, { equipment: ['home'] }, { equipment: ['gym'], daysPerWeek: 5, level: 'advanced' as const, fitnessGoals: ['fat_loss'] }, { equipment: ['gym'], daysPerWeek: 2 }]) {
    const r = recommendTemplates(a)
    expect(r).toHaveLength(3)
    expect(new Set(r.map((x) => x.templateId)).size).toBe(3)
    for (const x of r) expect(ROUTINE_TEMPLATES.some((t) => t.id === x.templateId)).toBe(true)
    expect(r.some((x) => /cardio|fat-loss/.test(x.templateId))).toBe(true)
  }
  expect(recommendTemplates({ equipment: ['home'] }).every((x) => x.templateId.startsWith('home'))).toBe(true)
})
