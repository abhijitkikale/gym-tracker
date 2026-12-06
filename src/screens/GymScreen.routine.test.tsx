import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { openDb } from '../db/db'
import { getActiveProfile } from '../db/profileRepo'
import { seedExercises } from '../db/exerciseRepo'
import { copyTemplate, listRoutines } from '../db/routineRepo'
import GymScreen from './GymScreen'

let n = 0
test('a routine lists its exercises, logs a set and can be saved as a new routine', async () => {
  const db = openDb(`t-gymroutine-${Date.now()}-${n++}`)
  await seedExercises(db)
  const profile = await getActiveProfile(db)
  const [routine] = await copyTemplate(db, profile.id, 'home-dumbbell-3')
  render(<GymScreen db={db} profile={profile} date="2026-12-09" onBack={() => {}} open={{ routineId: routine.id }} />)

  await userEvent.click(await screen.findByRole('button', { name: /^Log Dumbbell Bench Press/ }))
  expect(await screen.findByRole('heading', { name: /Dumbbell Bench Press/ })).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Weight (kg)'), '30')
  await userEvent.type(screen.getByLabelText('Reps'), '10')
  await userEvent.click(screen.getByRole('button', { name: 'Add set' }))
  expect(await screen.findByText(/1 of 3 sets/)).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Save as routine' }))
  expect(await screen.findByText(/Saved as routine "Workout 2026-12-09"/)).toBeInTheDocument()
  await waitFor(async () => expect((await listRoutines(db, profile.id)).some((r) => r.name === 'Workout 2026-12-09')).toBe(true))
})

test('a typed set can carry a warm-up flag, RPE and a note, and same as last time fills the fields', async () => {
  const db = openDb(`t-gymextras-${Date.now()}-${n++}`)
  await seedExercises(db)
  const profile = await getActiveProfile(db)
  const bench = (await db.exercises.toArray()).find((e) => e.name === 'Flat barbell bench press')!
  const { addSet } = await import('../db/workoutRepo')
  await addSet(db, profile.id, '2026-12-01', bench.id, 60, 8)
  render(<GymScreen db={db} profile={profile} date="2026-12-09" onBack={() => {}} open={{ exerciseId: bench.id }} />)

  await userEvent.click(await screen.findByRole('button', { name: 'Same as last time' }))
  expect(screen.getByLabelText('Weight (kg)')).toHaveValue('60')
  expect(screen.getByLabelText('Reps')).toHaveValue('8')
  await userEvent.click(screen.getByLabelText('Warm-up set'))
  await userEvent.type(screen.getByLabelText('RPE (1-10, optional)'), '7')
  await userEvent.type(screen.getByLabelText('Note (optional)'), 'smooth')
  await userEvent.click(screen.getByRole('button', { name: 'Add set' }))
  expect(await screen.findByText(/warm-up · RPE 7 · smooth/)).toBeInTheDocument()
  const stored = (await db.sets.toArray()).find((x) => x.date === '2026-12-09')!
  expect(stored).toMatchObject({ warmup: true, rpe: 7, note: 'smooth' })
})
