import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GymDb, newId } from '../db/db'
import { seedExercises } from '../db/exerciseRepo'
import { getActiveProfile } from '../db/profileRepo'
import { addCardio, addSet } from '../db/workoutRepo'
import CalendarScreen from './CalendarScreen'

test('tapping a day lists every exercise done: all sets and cardio', async () => {
  const db = new GymDb(`t-${newId()}`)
  const profile = await getActiveProfile(db)
  await seedExercises(db)
  const ex = await db.exercises.toArray()
  const lift = ex.find((e) => e.group !== 'cardio')!
  const cardioEx = ex.find((e) => e.group === 'cardio')!
  await addSet(db, profile.id, '2026-12-10', lift.id, 40, 8)
  await addSet(db, profile.id, '2026-12-10', lift.id, 40, 7)
  await addCardio(db, profile.id, '2026-12-10', cardioEx.id, { minutes: 12 })
  render(<CalendarScreen db={db} profileId={profile.id} onOpenDate={() => {}} today={new Date(2026, 11, 14)} />)
  await userEvent.click(await screen.findByTestId('day-2026-12-10'))
  const list = await screen.findByRole('list', { name: 'Exercises done' })
  expect(list).toHaveTextContent(/2 sets/)
  expect(list).toHaveTextContent('12 min')
})
