import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { openDb } from '../db/db'
import { getActiveProfile } from '../db/profileRepo'
import { copyTemplate } from '../db/routineRepo'
import { addSet, listSets } from '../db/workoutRepo'
import { ensureExerciseForLib, seedExercises } from '../db/exerciseRepo'
import library from '../data/library.json'
import type { LibraryExercise } from '../data/libraryTypes'
import { displayName } from '../lib/library'
import RoutinePanel from './RoutinePanel'

let n = 0
const TODAY = '2026-12-09'
async function setup() {
  const db = openDb(`t-panel-${Date.now()}-${n++}`)
  const profile = await getActiveProfile(db)
  const [routine] = await copyTemplate(db, profile.id, 'home-dumbbell-3')
  return { db, profile, routine }
}

test('lists the routine with progress and a tick logs a set with the values shown', async () => {
  const { db, profile, routine } = await setup()
  const onChanged = vi.fn()
  const onSession = vi.fn()
  render(<RoutinePanel db={db} profile={profile} routineId={routine.id} date={TODAY} sets={[]} onChanged={onChanged} onSession={onSession} />)
  expect(await screen.findByRole('heading', { name: routine.name })).toBeInTheDocument()
  expect((await screen.findAllByText(/0 of 3 sets/)).length).toBeGreaterThan(0)
  await userEvent.type(screen.getByLabelText('Weight (kg) for Dumbbell bench press set 1'), '24')
  await userEvent.click(screen.getByLabelText('Done: Dumbbell bench press set 1'))
  await waitFor(() => expect(onChanged).toHaveBeenCalled())
  const sets = await db.sets.toArray()
  expect(sets).toHaveLength(1)
  expect(sets[0]).toMatchObject({ weightKg: 24, reps: routine.items[0].repsMin, sessionId: expect.any(String) })
  expect(onSession).toHaveBeenCalledTimes(1)
})

test('weights and reps are prefilled from last time, and one tick repeats them', async () => {
  const { db, profile, routine } = await setup()
  const entry = (library as LibraryExercise[]).find((e) => e.libId === 'lib:dumbbell-bench-press')!
  const ex = await ensureExerciseForLib(db, { ...entry, name: displayName(entry.name) })
  await addSet(db, profile.id, '2026-12-01', ex.id, 22.5, 9)
  render(<RoutinePanel db={db} profile={profile} routineId={routine.id} date={TODAY} sets={[]} />)
  const w = await screen.findByLabelText('Weight (kg) for Dumbbell bench press set 1')
  await waitFor(() => expect(w).toHaveValue('22.5'))
  expect(screen.getByLabelText('Reps for Dumbbell bench press set 1')).toHaveValue('9')
  await userEvent.click(screen.getByLabelText('Done: Dumbbell bench press set 1'))
  await waitFor(async () => expect((await db.sets.toArray()).find((s) => s.date === TODAY)).toMatchObject({ weightKg: 22.5, reps: 9 }))
})

test('typing a heavier weight and more reps logs those values', async () => {
  const { db, profile, routine } = await setup()
  const entry = (library as LibraryExercise[]).find((e) => e.libId === 'lib:dumbbell-bench-press')!
  const ex = await ensureExerciseForLib(db, { ...entry, name: displayName(entry.name) })
  await addSet(db, profile.id, '2026-12-01', ex.id, 20, 8)
  render(<RoutinePanel db={db} profile={profile} routineId={routine.id} date={TODAY} sets={[]} />)
  const w = await screen.findByLabelText('Weight (kg) for Dumbbell bench press set 1')
  await waitFor(() => expect(w).toHaveValue('20'))
  await userEvent.clear(w)
  await userEvent.type(w, '25')
  const r = screen.getByLabelText('Reps for Dumbbell bench press set 1')
  await userEvent.clear(r)
  await userEvent.type(r, '10')
  await userEvent.click(screen.getByLabelText('Done: Dumbbell bench press set 1'))
  await waitFor(async () => expect((await db.sets.toArray()).find((s) => s.date === TODAY)).toMatchObject({ weightKg: 25, reps: 10 }))
})

test('an empty weight is refused with a message and nothing is saved', async () => {
  const { db, profile, routine } = await setup()
  render(<RoutinePanel db={db} profile={profile} routineId={routine.id} date={TODAY} sets={[]} />)
  await userEvent.click(await screen.findByLabelText('Done: Dumbbell bench press set 1'))
  expect(await screen.findByRole('alert')).toHaveTextContent(/enter a weight/i)
  expect(await db.sets.count()).toBe(0)
})

test('skip an exercise, add and remove sets, and add another exercise for today', async () => {
  const { db, profile, routine } = await setup()
  render(<RoutinePanel db={db} profile={profile} routineId={routine.id} date={TODAY} sets={[]} />)
  await userEvent.click(await screen.findByLabelText('Remove Dumbbell bench press from today'))
  expect(await screen.findByText('Removed from today')).toBeInTheDocument()
  await userEvent.click(screen.getByLabelText('Undo remove Dumbbell bench press'))
  expect(await screen.findByLabelText('Weight (kg) for Dumbbell bench press set 1')).toBeInTheDocument()
  await userEvent.click(screen.getByLabelText('Add a set to Dumbbell bench press'))
  expect(await screen.findByLabelText('Reps for Dumbbell bench press set 4')).toBeInTheDocument()
  await userEvent.click(screen.getByLabelText('Remove a set from Dumbbell bench press'))
  expect(screen.queryByLabelText('Reps for Dumbbell bench press set 4')).not.toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Find an exercise'), 'hammer curl')
  await userEvent.click(await screen.findByRole('button', { name: /^Add Hammer Curls to today/i }))
  expect(await screen.findByLabelText(/Weight \(kg\) for Hammer Curls set 1/i)).toBeInTheDocument()
})

test('Tick all as shown logs every remaining set in order', async () => {
  const { db, profile, routine } = await setup()
  const entry = (library as LibraryExercise[]).find((e) => e.libId === 'lib:dumbbell-bench-press')!
  const ex = await ensureExerciseForLib(db, { ...entry, name: displayName(entry.name) })
  await addSet(db, profile.id, '2026-12-01', ex.id, 20, 10)
  render(<RoutinePanel db={db} profile={profile} routineId={routine.id} date={TODAY} sets={[]} />)
  const w = await screen.findByLabelText('Weight (kg) for Dumbbell bench press set 1')
  await waitFor(() => expect(w).toHaveValue('20'))
  await userEvent.click(screen.getByLabelText('All remaining sets as shown for Dumbbell bench press'))
  await waitFor(async () => expect(await db.sets.count()).toBe(1 + routine.items[0].sets))
})

test('the day can be switched to another routine', async () => {
  const { db, profile, routine } = await setup()
  await copyTemplate(db, profile.id, 'full-body-3')
  const change = vi.fn()
  render(<RoutinePanel db={db} profile={profile} routineId={routine.id} date={TODAY} sets={[]} onChangeRoutine={change} />)
  const sel = await screen.findByLabelText('Today I am doing')
  await userEvent.selectOptions(sel, (await db.routines.toArray()).find((r) => r.id !== routine.id)!.id)
  expect(change).toHaveBeenCalled()
})

test('shows done sets and a summary with a new record on finish', async () => {
  const { db, profile, routine } = await setup()
  const entry = (library as LibraryExercise[]).find((e) => e.libId === 'lib:dumbbell-bench-press')!
  const ex = await ensureExerciseForLib(db, { ...entry, name: displayName(entry.name) })
  await addSet(db, profile.id, '2026-12-01', ex.id, 20, 10)
  await addSet(db, profile.id, TODAY, ex.id, 25, 10)
  const sets = await listSets(db, profile.id, TODAY)
  render(<RoutinePanel db={db} profile={profile} routineId={routine.id} date={TODAY} sets={sets} />)
  expect(await screen.findByText(/1 of 3 sets/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Finish workout' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Yes, finish' }))
  expect(await screen.findByText('Workout complete')).toBeInTheDocument()
  expect(screen.getByText('Sets: 1')).toBeInTheDocument()
  expect(screen.getByText(/Dumbbell Bench Press: best weight 25 kg/i)).toBeInTheDocument()
  await waitFor(async () => expect((await db.sessions.toArray())[0].endedAt).toBeTruthy())
})

test('a deleted routine shows a friendly message', async () => {
  const { db, profile } = await setup()
  render(<RoutinePanel db={db} profile={profile} routineId="gone" date={TODAY} sets={[]} />)
  expect(await screen.findByText(/no longer exists/)).toBeInTheDocument()
})

test('suggests more weight when every set last time reached the top of the rep range', async () => {
  const { db, profile, routine } = await setup()
  const entry = (library as LibraryExercise[]).find((e) => e.libId === 'lib:dumbbell-bench-press')!
  const ex = await ensureExerciseForLib(db, { ...entry, name: displayName(entry.name) })
  const top = routine.items[0].repsMax
  for (let i = 0; i < routine.items[0].sets; i++) await addSet(db, profile.id, '2026-12-01', ex.id, 20, top)
  render(<RoutinePanel db={db} profile={profile} routineId={routine.id} date={TODAY} sets={[]} />)
  expect(await screen.findByText(/Try 22.5 kg/)).toBeInTheDocument()
})

test('with no history, the next set repeats the set just logged today', async () => {
  const { db, profile, routine } = await setup()
  const entry = (library as LibraryExercise[]).find((e) => e.libId === 'lib:dumbbell-bench-press')!
  const ex = await ensureExerciseForLib(db, { ...entry, name: displayName(entry.name) })
  const logged = await addSet(db, profile.id, TODAY, ex.id, 18, 11)
  render(<RoutinePanel db={db} profile={profile} routineId={routine.id} date={TODAY} sets={[logged]} />)
  const w = await screen.findByLabelText('Weight (kg) for Dumbbell bench press set 2')
  expect(w).toHaveValue('18')
  expect(screen.getByLabelText('Reps for Dumbbell bench press set 2')).toHaveValue('11')
})

test('free workout: one search box, a new exercise comes first with 3 standard sets, Finish records the day', async () => {
  const db = openDb(`t-free-${Date.now()}-${n++}`)
  const profile = await getActiveProfile(db)
  render(<RoutinePanel db={db} profile={profile} routineId="free" date={TODAY} sets={[]} />)
  expect(await screen.findByRole('heading', { name: 'Free workout' })).toBeInTheDocument()
  expect(screen.getAllByLabelText('Find an exercise')).toHaveLength(1)
  await userEvent.type(screen.getByLabelText('Find an exercise'), 'hammer curl')
  await userEvent.click(await screen.findByRole('button', { name: /^Add Hammer Curls to today/i }))
  expect(await screen.findByLabelText(/Weight \(kg\) for Hammer Curls set 3/i)).toBeInTheDocument()
  expect(screen.queryByLabelText(/Weight \(kg\) for Hammer Curls set 4/i)).toBeNull()
  await userEvent.type(screen.getByLabelText('Find an exercise'), 'preacher curl')
  await userEvent.click((await screen.findAllByRole('button', { name: /^Add .*Preacher.* to today/i }))[0])
  await screen.findByLabelText(/Weight \(kg\) for .*Preacher.* set 1/i)
  const first = document.querySelector('.ws-item')!
  expect(first.getAttribute('aria-label')).toMatch(/Preacher/i)
  await userEvent.click(screen.getByRole('button', { name: 'Finish workout' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Yes, finish' }))
  expect(await screen.findByText('Workout complete')).toBeInTheDocument()
  const ended = (await db.sessions.toArray()).filter((s) => s.endedAt)
  expect(ended).toHaveLength(1)
})

test('Discard workout asks first, then removes what was logged today', async () => {
  const db = openDb(`t-discard-${Date.now()}`)
  await seedExercises(db)
  const profile = await getActiveProfile(db)
  const bench = (await db.exercises.toArray()).find((e) => e.name === 'Flat barbell bench press')!
  const { addSet } = await import('../db/workoutRepo')
  await addSet(db, profile.id, '2026-12-10', bench.id, 60, 8)
  const onDiscarded = vi.fn()
  const Wrapper = () => <RoutinePanel db={db} profile={profile} routineId="free" date="2026-12-10" sets={[]} onDiscarded={onDiscarded} />
  render(<Wrapper />)
  await userEvent.click(await screen.findByRole('button', { name: 'Discard workout' }))
  await userEvent.click(screen.getByRole('button', { name: 'Keep it' }))
  expect(onDiscarded).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Discard workout' }))
  await userEvent.click(screen.getByRole('button', { name: 'Yes, discard' }))
  await waitFor(() => expect(onDiscarded).toHaveBeenCalled())
})

test('Finish exercise moves it below the unfinished one, and last weights are filled in for added exercises', async () => {
  localStorage.clear()
  const db = openDb(`t-finishex-${Date.now()}`)
  await seedExercises(db)
  const profile = await getActiveProfile(db)
  const all = await db.exercises.toArray()
  const bench = all.find((e) => e.name === 'Flat barbell bench press')!
  const other = all.find((e) => e.id !== bench.id && e.group !== 'cardio')!
  await addSet(db, profile.id, '2026-12-01', bench.id, 55, 9)
  const routine = { id: 'r-fin', profileId: profile.id, name: 'Two', items: [{ exerciseId: bench.id, sets: 1, repsMin: 8, repsMax: 12 }, { exerciseId: other.id, sets: 1, repsMin: 8, repsMax: 12 }], createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' }
  await db.routines.put(routine)
  const view = (sets: Awaited<ReturnType<typeof listSets>>) => <RoutinePanel db={db} profile={profile} routineId="r-fin" date="2026-12-10" sets={sets} />
  const { rerender } = render(view([]))
  expect(await screen.findByLabelText(`Weight (kg) for ${bench.name} set 1`)).toHaveValue('55')
  expect(screen.getByLabelText(`Reps for ${bench.name} set 1`)).toHaveValue('9')
  await userEvent.click(screen.getByRole('button', { name: `Add warm-up set for ${bench.name}` }))
  expect(screen.getByTitle('Warm-up set')).toHaveTextContent('W')
  await addSet(db, profile.id, '2026-12-10', bench.id, 55, 9)
  rerender(view(await listSets(db, profile.id, '2026-12-10')))
  await userEvent.click(screen.getByRole('button', { name: `Finish ${bench.name}` }))
  expect(screen.getAllByRole('group').map((g) => g.getAttribute('aria-label')).filter((n) => n === bench.name || n === other.name)).toEqual([other.name, bench.name])
  expect(screen.getByRole('button', { name: `Reopen ${bench.name}` })).toBeInTheDocument()
})

test('exercises start closed, and ones trained before in this routine come back', async () => {
  localStorage.clear()
  const db = openDb(`t-before-${Date.now()}`)
  await seedExercises(db)
  const profile = await getActiveProfile(db)
  const all = (await db.exercises.toArray()).filter((e) => e.group === 'legs')
  const [planned, added, elsewhere] = all
  await db.routines.put({ id: 'r-legs', profileId: profile.id, name: 'Legs', dayType: 'legs', items: [{ exerciseId: planned.id, sets: 3, repsMin: 8, repsMax: 12 }], createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' })
  await db.sessions.put({ id: 's1', profileId: profile.id, date: '2026-12-03', startedAt: '2026-12-03T10:00:00Z', routineId: 'r-legs' })
  await addSet(db, profile.id, '2026-12-03', added.id, 80, 10, undefined, { sessionId: 's1' })
  await addSet(db, profile.id, '2026-12-02', elsewhere.id, 40, 10)
  render(<RoutinePanel db={db} profile={profile} routineId="r-legs" date="2026-12-10" sets={[]} />)
  const card = await screen.findByRole('group', { name: added.name })
  expect(card).toHaveClass('closed')
  await waitFor(() => expect(screen.getByLabelText(`Weight (kg) for ${added.name} set 1`)).toHaveValue('80'))
  await userEvent.click(card.querySelector('button.ws-head')!)
  expect(card).not.toHaveClass('closed')
  expect(screen.getByRole('button', { name: `Add ${elsewhere.name} again` })).toBeInTheDocument()
})
