import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { openDb } from '../db/db'
import { getActiveProfile } from '../db/profileRepo'
import { seedExercises } from '../db/exerciseRepo'
import { blankRoutine, copyTemplate, listRoutines, saveRoutine } from '../db/routineRepo'
import GymScreen from './GymScreen'

let n = 0
test('a routine lists its exercises, logs a set and can be saved as a new routine', async () => {
  const db = openDb(`t-gymroutine-${Date.now()}-${n++}`)
  await seedExercises(db)
  const profile = await getActiveProfile(db)
  const [routine] = await copyTemplate(db, profile.id, 'home-dumbbell-3')
  render(<GymScreen db={db} profile={profile} date="2026-12-09" onBack={() => {}} open={{ routineId: routine.id }} />)

  await userEvent.type(await screen.findByLabelText('Weight (kg) for Dumbbell bench press set 1', undefined, { timeout: 8000 }), '30')
  await userEvent.click(screen.getByLabelText('Done: Dumbbell bench press set 1'))
  expect(await screen.findByText(/1 of 3 sets/)).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Save as routine' }))
  const nameBox = screen.getByLabelText('Routine name')
  await userEvent.clear(nameBox)
  await userEvent.type(nameBox, 'Push day')
  await userEvent.selectOptions(screen.getByLabelText('Day type'), 'push')
  await userEvent.click(screen.getByRole('button', { name: 'Save routine' }))
  expect(await screen.findByText(/Saved as routine "Push day"/)).toBeInTheDocument()
  await waitFor(async () => expect((await listRoutines(db, profile.id)).some((r) => r.name === 'Push day' && r.dayType === 'push')).toBe(true))
}, 20000)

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

test('the Gym page lists saved routines with their day type and starts one', async () => {
  const db = openDb(`t-gymlist-${Date.now()}-${n++}`)
  await seedExercises(db)
  const profile = await getActiveProfile(db)
  await saveRoutine(db, { ...blankRoutine(profile.id, 'Leg day'), dayType: 'legs', items: [{ name: 'Squat', sets: 3, repsMin: 5, repsMax: 5 }] })
  render(<GymScreen db={db} profile={profile} date="2026-12-09" onBack={() => {}} />)
  expect(await screen.findByText(/Legs · 1 exercises/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Start Leg day' }))
  expect(await screen.findByText(/0 of 3 sets/)).toBeInTheDocument()
})

test('the goal and plan name are shown above the day list', async () => {
  const db = openDb(`t-gymgoal-${Date.now()}-${n++}`)
  await seedExercises(db)
  const profile = { ...(await getActiveProfile(db)), planName: 'Summer plan', goalText: 'Reach 80 kg' }
  await saveRoutine(db, { ...blankRoutine(profile.id, 'Push day'), dayType: 'push', items: [{ name: 'Bench', sets: 3, repsMin: 5, repsMax: 5 }] })
  render(<GymScreen db={db} profile={profile} date="2026-12-09" onBack={() => {}} />)
  expect(await screen.findByRole('heading', { name: 'Summer plan' })).toBeInTheDocument()
  expect(screen.getByText(/Reach 80 kg/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Start Push day' })).toBeInTheDocument()
})

test('a free workout lets you tick several exercises for the day, like a routine', async () => {
  localStorage.clear()
  const db = openDb(`t-gymfree-${Date.now()}-${n++}`)
  await seedExercises(db)
  const profile = await getActiveProfile(db)
  render(<GymScreen db={db} profile={profile} date="2026-12-10" onBack={() => {}} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Push' }))
  const boxes = await screen.findAllByRole('checkbox', { name: /^Tick / })
  expect(boxes.length).toBeGreaterThan(3)
  await userEvent.click(boxes[0])
  await userEvent.click(boxes[1])
  const today = await screen.findByRole('group', { name: "Today's exercises" })
  await waitFor(() => expect(today.querySelectorAll('button')).toHaveLength(2))
  await userEvent.click(boxes[1])
  await waitFor(() => expect(today.querySelectorAll('button')).toHaveLength(1))
})
