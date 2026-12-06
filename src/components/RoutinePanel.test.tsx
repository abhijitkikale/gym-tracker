import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { openDb } from '../db/db'
import { getActiveProfile } from '../db/profileRepo'
import { copyTemplate } from '../db/routineRepo'
import { addSet, listSets } from '../db/workoutRepo'
import { ensureExerciseForLib } from '../db/exerciseRepo'
import library from '../data/library.json'
import type { LibraryExercise } from '../data/libraryTypes'
import RoutinePanel from './RoutinePanel'

let n = 0
const TODAY = '2026-12-09'
async function setup() {
  const db = openDb(`t-panel-${Date.now()}-${n++}`)
  const profile = await getActiveProfile(db)
  const [routine] = await copyTemplate(db, profile.id, 'home-dumbbell-3')
  return { db, profile, routine }
}

test('lists the routine with progress and selects an exercise', async () => {
  const { db, profile, routine } = await setup()
  const select = vi.fn()
  const onSession = vi.fn()
  render(<RoutinePanel db={db} profile={profile} routineId={routine.id} date={TODAY} sets={[]} onSelectExercise={select} onSession={onSession} />)
  expect(await screen.findByRole('heading', { name: routine.name })).toBeInTheDocument()
  expect((await screen.findAllByText(/0 of 3 sets/)).length).toBeGreaterThan(0)
  await userEvent.click(screen.getByRole('button', { name: /^Log Dumbbell Bench Press/i }))
  expect(select).toHaveBeenCalled()
  expect(onSession).toHaveBeenCalledTimes(1)
})

test('shows done sets and a summary with a new record on finish', async () => {
  const { db, profile, routine } = await setup()
  const entry = (library as LibraryExercise[]).find((e) => e.libId === 'lib:dumbbell-bench-press')!
  const ex = await ensureExerciseForLib(db, entry)
  await addSet(db, profile.id, '2026-12-01', ex.id, 20, 10)
  await addSet(db, profile.id, TODAY, ex.id, 25, 10)
  const sets = await listSets(db, profile.id, TODAY)
  render(<RoutinePanel db={db} profile={profile} routineId={routine.id} date={TODAY} sets={sets} onSelectExercise={() => {}} />)
  expect(await screen.findByText(/1 of 3 sets/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Finish workout' }))
  expect(await screen.findByText('Workout complete')).toBeInTheDocument()
  expect(screen.getByText('Sets: 1')).toBeInTheDocument()
  expect(screen.getByText(/Dumbbell Bench Press: best weight 25 kg/i)).toBeInTheDocument()
  await waitFor(async () => expect((await db.sessions.toArray())[0].endedAt).toBeTruthy())
})

test('a deleted routine shows a friendly message', async () => {
  const { db, profile } = await setup()
  render(<RoutinePanel db={db} profile={profile} routineId="gone" date={TODAY} sets={[]} onSelectExercise={() => {}} />)
  expect(await screen.findByText(/no longer exists/)).toBeInTheDocument()
})

test('suggests more weight when every set last time reached the top of the rep range', async () => {
  const { db, profile, routine } = await setup()
  const entry = (library as LibraryExercise[]).find((e) => e.libId === 'lib:dumbbell-bench-press')!
  const ex = await ensureExerciseForLib(db, entry)
  const top = routine.items[0].repsMax
  for (let i = 0; i < routine.items[0].sets; i++) await addSet(db, profile.id, '2026-12-01', ex.id, 20, top)
  render(<RoutinePanel db={db} profile={profile} routineId={routine.id} date={TODAY} sets={[]} onSelectExercise={() => {}} />)
  expect(await screen.findByText(/Try 22.5 kg/)).toBeInTheDocument()
})
