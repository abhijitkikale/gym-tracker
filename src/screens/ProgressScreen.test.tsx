import 'fake-indexeddb/auto'
import { vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addFood, setHabits } from '../db/dailyRepo'
import { GymDb, newId } from '../db/db'
import { seedExercises } from '../db/exerciseRepo'
import { getActiveProfile, updateProfile } from '../db/profileRepo'
import { toDateKey } from '../lib/dateKey'
import { addDays } from '../lib/progress'
import { addCardio, addSet } from '../db/workoutRepo'
import { loadSampleData } from '../db/sampleData'
import ProgressScreen from './ProgressScreen'

async function setup(patch: Parameters<typeof updateProfile>[1] = {}) {
  const db = new GymDb(`t-${newId()}`)
  await getActiveProfile(db)
  await seedExercises(db)
  const profile = await updateProfile(db, patch)
  return { db, profile }
}

const today = toDateKey(new Date())
const daysAgo = (n: number) => addDays(today, -n)

function show(db: GymDb, profile: Awaited<ReturnType<typeof setup>>['profile'], extra = {}) {
  const props = { onBack: () => {}, onOpenGym: vi.fn(), onOpenBody: vi.fn(), onOpenHealth: vi.fn(), ...extra }
  render(<ProgressScreen db={db} profile={profile} {...props} />)
  return props
}

test('exercise segment defaults to last trained exercise and shows best set, PR and sessions', async () => {
  const { db, profile } = await setup()
  await addSet(db, profile.id, daysAgo(10), 'chest-flat-barbell-bench-press', 60, 10)
  await addSet(db, profile.id, daysAgo(10), 'chest-flat-barbell-bench-press', 60, 8)
  await addSet(db, profile.id, daysAgo(3), 'chest-flat-barbell-bench-press', 70, 5)
  const props = show(db, profile)
  await userEvent.click(screen.getByRole('button', { name: 'Exercises' }))
  expect(await screen.findAllByText('70 kg × 5')).toHaveLength(2)
  expect(screen.getByRole('combobox', { name: 'Exercise' })).toHaveDisplayValue('Flat barbell bench press')
  expect(screen.getByText('60 kg × 10, 60 kg × 8')).toBeInTheDocument()
  expect(screen.getByText('PR')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Top set weight chart' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Volume' }))
  expect(screen.getByRole('img', { name: 'Total volume chart' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: daysAgo(10) }))
  expect(props.onOpenGym).toHaveBeenCalledWith(daysAgo(10))
})

test('range filter hides old sessions; weights follow the profile unit', async () => {
  const { db, profile } = await setup({ weightUnit: 'lb' })
  await addSet(db, profile.id, daysAgo(60), 'chest-flat-barbell-bench-press', 45.359237, 10)
  await addSet(db, profile.id, daysAgo(2), 'chest-flat-barbell-bench-press', 90.718474, 5)
  show(db, profile)
  await userEvent.click(screen.getByRole('button', { name: 'Exercises' }))
  expect(await screen.findAllByText('200 lb × 5')).toHaveLength(2)
  expect(screen.getByText('100 lb × 10')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '30 days' }))
  expect(screen.queryByText('100 lb × 10')).not.toBeInTheDocument()
  expect(screen.getAllByText('200 lb × 5').length).toBeGreaterThan(0)
})

test('empty state when an exercise has no sets', async () => {
  const { db, profile } = await setup()
  show(db, profile)
  await userEvent.click(screen.getByRole('button', { name: 'Exercises' }))
  expect(await screen.findByText('Choose an exercise to see your progress.')).toBeInTheDocument()
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Exercise' }), 'Flat barbell bench press')
  expect(await screen.findByText('No sets logged for this exercise yet.')).toBeInTheDocument()
})

test('cardio exercise charts minutes or km', async () => {
  const { db, profile } = await setup()
  await addCardio(db, profile.id, daysAgo(1), 'cardio-treadmill', { minutes: 20, km: 3 })
  await addCardio(db, profile.id, daysAgo(2), 'cardio-treadmill', { minutes: 30 })
  show(db, profile)
  await userEvent.click(screen.getByRole('button', { name: 'Exercises' }))
  expect(await screen.findByRole('img', { name: 'Cardio minutes chart' })).toBeInTheDocument()
  expect(screen.getByText('20 min, 3 km')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Km' }))
  expect(screen.getByRole('img', { name: 'Cardio km chart' })).toBeInTheDocument()
})

test('daily segment charts, lists days and edits a past day', async () => {
  const { db, profile } = await setup({ goals: { kcal: 2000 } })
  const d = daysAgo(2)
  await addFood(db, profile.id, d, 'Rice', 300, 'lunch')
  await setHabits(db, profile.id, d, { waterGlasses: 6 })
  show(db, profile)
  await userEvent.click(screen.getByRole('button', { name: 'Daily' }))
  expect(await screen.findByRole('img', { name: 'Calories chart' })).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Mood chart' })).toBeInTheDocument()
  expect(await screen.findByText('300 kcal · 6 glasses')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: d }))
  expect(await screen.findByRole('heading', { name: d })).toBeInTheDocument()
  expect(await screen.findByText('Rice')).toBeInTheDocument()
  expect(screen.getByLabelText('Water (glasses)')).toHaveValue('6')
  // edit food, add, delete, and habits
  await userEvent.click(screen.getByRole('button', { name: 'Edit Rice' }))
  const kcal = screen.getByLabelText('Edit calories')
  await userEvent.clear(kcal)
  await userEvent.type(kcal, '350')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('350 kcal')).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Food name'), 'Egg')
  await userEvent.type(screen.getByLabelText('Calories'), '70')
  await userEvent.click(screen.getByRole('button', { name: 'Add food' }))
  expect(await screen.findByText('Egg')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Delete Rice' }))
  await waitFor(() => expect(screen.queryByText('Rice')).not.toBeInTheDocument())
  const water = screen.getByLabelText('Water (glasses)')
  await userEvent.clear(water)
  await userEvent.type(water, '9')
  await userEvent.click(screen.getByRole('button', { name: 'Mood 4' }))
  await userEvent.click(screen.getByRole('button', { name: 'Save habits' }))
  expect(await screen.findByText('Saved.')).toBeInTheDocument()
  await userEvent.type(water, 'x')
  await userEvent.click(screen.getByRole('button', { name: 'Save habits' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Water must be')
  await userEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(await screen.findByText('70 kcal · 9 glasses · mood 4')).toBeInTheDocument()
})

test('body segment links to body sizes and health', async () => {
  const { db, profile } = await setup()
  const props = show(db, profile)
  await userEvent.click(screen.getByRole('button', { name: 'Body' }))
  await userEvent.click(screen.getByRole('button', { name: /Body sizes/ }))
  await userEvent.click(screen.getByRole('button', { name: /Health/ }))
  expect(props.onOpenBody).toHaveBeenCalled()
  expect(props.onOpenHealth).toHaveBeenCalled()
  expect(within(screen.getByRole('group', { name: 'Progress section' })).getByRole('button', { name: 'Body' })).toHaveAttribute('aria-pressed', 'true')
})

test('shows a light sample data hint with a link to Settings only when sample rows exist', async () => {
  const db = new GymDb(`t-${newId()}`)
  const p = await getActiveProfile(db)
  const onOpenSettings = vi.fn()
  const { unmount } = render(<ProgressScreen db={db} profile={p} onBack={() => {}} onOpenSettings={onOpenSettings} />)
  await screen.findByRole('heading', { name: 'Progress' })
  expect(screen.queryByText(/Sample data is on/)).toBeNull()
  unmount()
  await loadSampleData(db, p.id, '2026-12-04')
  render(<ProgressScreen db={db} profile={p} onBack={() => {}} onOpenSettings={onOpenSettings} />)
  expect(await screen.findByText(/Sample data is on/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Manage in Settings' }))
  expect(onOpenSettings).toHaveBeenCalled()
})

test('muscles segment is the default and totals volume per muscle group', async () => {
  const { db, profile } = await setup()
  await addSet(db, profile.id, daysAgo(2), 'chest-flat-barbell-bench-press', 60, 10)
  await addSet(db, profile.id, daysAgo(1), 'chest-flat-barbell-bench-press', 60, 10)
  show(db, profile)
  const chest = await screen.findByRole('button', { name: 'Chest progress' })
  expect(chest).toHaveTextContent('2 sets · 2 days · 1,200 kg')
  expect(screen.getByRole('button', { name: 'Back progress' })).toHaveTextContent('Not trained')
  await userEvent.click(chest)
  expect(screen.getByRole('img', { name: 'Chest weekly volume chart' })).toBeInTheDocument()
})
