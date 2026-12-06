import { dueReminders, readReminders } from './reminders'

const mon = new Date(2026, 11, 7, 9) // Monday 7 Dec 2026
test('reads defaults and ignores bad data', () => {
  expect(readReminders({})).toEqual({ workout: false, days: [], weight: false })
  expect(readReminders({ reminders: { workout: true, days: [0, 9, 'x', 2], weight: 'yes' } })).toEqual({ workout: true, days: [0, 2], weight: false })
})
test('workout reminder only on a training day with nothing logged', () => {
  const r = { workout: true, days: [0], weight: false }
  expect(dueReminders(r, { now: mon, trainedToday: false })).toHaveLength(1)
  expect(dueReminders(r, { now: mon, trainedToday: true })).toHaveLength(0)
  expect(dueReminders({ ...r, days: [1] }, { now: mon, trainedToday: false })).toHaveLength(0)
  expect(dueReminders({ ...r, workout: false }, { now: mon, trainedToday: false })).toHaveLength(0)
})
test('weight reminder after a week or when never logged', () => {
  const r = { workout: false, days: [], weight: true }
  expect(dueReminders(r, { now: mon, trainedToday: false })).toHaveLength(1)
  expect(dueReminders(r, { now: mon, trainedToday: false, lastWeightDate: '2026-11-20' })).toHaveLength(1)
  expect(dueReminders(r, { now: mon, trainedToday: false, lastWeightDate: '2026-12-05' })).toHaveLength(0)
})
