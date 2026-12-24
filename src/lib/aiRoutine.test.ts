import { expect, test } from 'vitest'
import type { LibraryExercise } from '../data/libraryTypes'
import { buildPrompt, parsePlan, weekOrder } from './aiRoutine'

const ex = (name: string, equipment = 'barbell', category = 'strength'): LibraryExercise => ({ libId: `lib:${name}`, name, group: 'chest', equipment, category, level: 'beginner', primary: ['chest'], secondary: [], steps: [], tips: [], mistakes: [], aliases: [], riskTags: [] })
const lib = [ex('Barbell Squat'), ex('Triceps Pushdown', 'cable'), ex('Running, Treadmill', 'machine', 'cardio'), ex('Pushups', 'body only')]

test('the prompt carries my details and only exercises that suit the equipment', () => {
  const p = buildPrompt({ sex: 'male', age: 40, weightKg: 80, goal: 'Build muscle', minutes: 60, weekdays: [0, 1], kit: 'body', unit: 'kg', bests: [] }, lib)
  expect(p).toContain('Male, 40 years old, 80 kg.')
  expect(p).toContain('I train on Sunday, Monday, about 60 minutes')
  expect(p).toContain('Pushups | chest')
  expect(p).not.toContain('Barbell Squat | chest')
})

test('reads an answer wrapped in chat text and orders the week', () => {
  const answer = `Here you go:\n\`\`\`json
  {"program":"PL","weeks":6,"routines":[
    {"name":"Legs","days":["Thursday","Monday"],"exercises":[{"name":"barbell squat","sets":4,"reps":"6-8","warmup":true},{"name":"Unknown Move","reps":10,"superset":true},{"name":"Pushups","reps":10}]},
    {"name":"Cardio","days":["Tue"],"exercises":[{"name":"Running, Treadmill","time":900}]}]}
  \`\`\``
  const plan = parsePlan(answer, lib)
  const [legs, cardio] = plan.routines
  expect(legs.exercises[0].item).toMatchObject({ libId: 'lib:Barbell Squat', sets: 4, repsMin: 6, repsMax: 8, warmup: true })
  expect(legs.exercises[1].match).toBeUndefined()
  expect(legs.exercises[1].item.supersetGroup).toBe(legs.exercises[2].item.supersetGroup)
  expect(cardio.exercises[0].item).toMatchObject({ sets: 1, note: '15 min' })
  expect(weekOrder(plan)).toEqual({ weekdays: [1, 2, 4], order: [0, 1, 0] })
})

test('says so when the text is not a plan', () => {
  expect(() => parsePlan('sorry', lib)).toThrow(/whole reply/)
  expect(() => parsePlan('{"routines":[]}', lib)).toThrow(/No exercises/)
})
