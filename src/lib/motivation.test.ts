import { greeting } from './motivation'

test('uses the name and a goal line', () => {
  const g = greeting({ name: 'Asha', fitnessGoals: ['fat_loss'] }, new Date(2026, 0, 5, 8))
  expect(g.title).toBe('Good morning, Asha')
  expect(g.line.length).toBeGreaterThan(10)
})
test('no name and no goal still gives a line', () => {
  const g = greeting({ name: 'Me' }, new Date(2026, 0, 5, 19))
  expect(g.title).toBe('Good evening')
  expect(g.line).toBeTruthy()
})
test('own goal text is shown when set', () => {
  expect(greeting({ name: 'A', goalText: 'Reach 80 kg' }).line).toBe('Your goal: Reach 80 kg')
})
