import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import { GymDb, newId } from '../db/db'
import { getActiveProfile } from '../db/profileRepo'
import { blankRoutine, saveRoutine } from '../db/routineRepo'
import { finishSession, startSession } from '../db/sessionRepo'
import { toDateKey } from '../lib/dateKey'
import TrainCard from './TrainCard'

test('after a workout is logged, Today says it is done and offers an extra workout', async () => {
  const db = new GymDb(`t-${newId()}`)
  const profile = await getActiveProfile(db)
  await saveRoutine(db, { ...blankRoutine(profile.id, 'Pull day'), items: [{ name: 'Row', sets: 3, repsMin: 8, repsMax: 10 }] })
  const ses = await startSession(db, profile.id, toDateKey(new Date()))
  await finishSession(db, ses.id)
  render(<TrainCard db={db} profile={profile} onStart={() => {}} onFree={() => {}} workedOut />)
  expect(await screen.findByText(/workout is done/i)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add an extra workout' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Start workout' })).toBeNull()
})

test('a workout that was started but not finished is shown as in progress, not done', async () => {
  const db = new GymDb(`t-${newId()}`)
  const profile = await getActiveProfile(db)
  await saveRoutine(db, { ...blankRoutine(profile.id, 'Pull day'), items: [{ name: 'Row', sets: 3, repsMin: 8, repsMax: 10 }] })
  render(<TrainCard db={db} profile={profile} onStart={() => {}} onFree={() => {}} workedOut />)
  expect(await screen.findByRole('button', { name: 'Continue workout' })).toBeInTheDocument()
  expect(screen.queryByText(/workout is done/i)).toBeNull()
})
