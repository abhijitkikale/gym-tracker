import 'fake-indexeddb/auto'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { GymDb, newId } from '../db/db'
import { addCustomExercise, seedExercises } from '../db/exerciseRepo'
import { getActiveProfile } from '../db/profileRepo'
import type { SpeechEngine } from '../voice/speech'
import GymScreen from './GymScreen'

beforeEach(() => localStorage.clear())

async function setup(engine?: SpeechEngine) {
  const db = new GymDb(`t-${newId()}`)
  await seedExercises(db)
  const profile = await getActiveProfile(db)
  render(
    <GymScreen
      db={db}
      profile={profile}
      date="2026-11-01"
      engine={engine ?? { isAvailable: () => false, listen: async () => '' }}
      onBack={() => {}}
    />,
  )
  await screen.findByRole('option', { name: 'Flat barbell bench press' })
  return { db }
}

const exerciseNames = () =>
  within(screen.getByLabelText('Exercise'))
    .getAllByRole('option')
    .map((o) => o.textContent)

test('defaults to All and lists every strength exercise', async () => {
  await setup()
  expect(screen.getByLabelText('Muscle group')).toHaveValue('all')
  expect(exerciseNames()).toEqual(expect.arrayContaining(['Flat barbell bench press', 'Barbell squat', 'Barbell curl']))
})

test('choosing a group filters the exercise list and is remembered', async () => {
  await setup()
  await userEvent.selectOptions(screen.getByLabelText('Muscle group'), 'chest')
  const names = exerciseNames()
  expect(names).toContain('Flat barbell bench press')
  expect(names).not.toContain('Barbell squat')
  expect(localStorage.getItem('gym.exerciseGroup')).toBe('chest')
})

test('a custom exercise appears under its group', async () => {
  const db = new GymDb(`t-${newId()}`)
  await seedExercises(db)
  await addCustomExercise(db, 'Zottman curl', 'biceps')
  const profile = await getActiveProfile(db)
  render(
    <GymScreen db={db} profile={profile} date="2026-11-01" engine={{ isAvailable: () => false, listen: async () => '' }} onBack={() => {}} />,
  )
  await screen.findByRole('option', { name: 'Zottman curl' })
  await userEvent.selectOptions(screen.getByLabelText('Muscle group'), 'biceps')
  expect(exerciseNames()).toContain('Zottman curl')
  await userEvent.selectOptions(screen.getByLabelText('Muscle group'), 'legs')
  expect(exerciseNames()).not.toContain('Zottman curl')
})

test('voice matching searches all exercises regardless of the group filter', async () => {
  const engine: SpeechEngine = { isAvailable: () => true, listen: vi.fn(async () => 'barbell squat') }
  await setup(engine)
  await userEvent.selectOptions(screen.getByLabelText('Muscle group'), 'chest')
  await userEvent.click(screen.getByRole('button', { name: 'Say exercise' }))
  expect(await screen.findByRole('heading', { name: 'Barbell squat' })).toBeInTheDocument()
  expect(screen.getByLabelText('Exercise')).toHaveValue('legs-barbell-squat')
})
