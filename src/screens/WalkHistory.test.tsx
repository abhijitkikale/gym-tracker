import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GymDb, newId } from '../db/db'
import { getActiveProfile } from '../db/profileRepo'
import { addCardio } from '../db/workoutRepo'
import { SHARED_PROFILE_ID } from '../db/types'
import WalkHistory from './WalkHistory'

test('lists saved walks newest first with totals and a route toggle', async () => {
  const db = new GymDb(`t-${newId()}`)
  const profile = await getActiveProfile(db)
  await db.exercises.add({ id: 'w1', profileId: SHARED_PROFILE_ID, name: 'Walking', group: 'cardio', custom: false })
  await addCardio(db, profile.id, '2026-12-01', 'w1', { km: 2, minutes: 24 }, [[[19.07, 72.87], [19.08, 72.88]]])
  await addCardio(db, profile.id, '2026-12-05', 'w1', { km: 3, minutes: 36 })
  render(<WalkHistory db={db} profile={profile} />)
  expect(await screen.findByText(/5 km in 60 minutes/)).toBeInTheDocument()
  expect(screen.getAllByRole('listitem')).toHaveLength(2)
  expect(screen.getAllByRole('button', { name: 'View route' })).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: 'View route' }))
  expect(screen.getByRole('button', { name: 'Hide route' })).toBeInTheDocument()
})

test('says so when nothing is saved', async () => {
  const db = new GymDb(`t-${newId()}`)
  const profile = await getActiveProfile(db)
  render(<WalkHistory db={db} profile={profile} />)
  expect(await screen.findByText(/No walks or runs saved yet/)).toBeInTheDocument()
})
