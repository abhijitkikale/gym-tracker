import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { GymDb, newId } from '../db/db'
import { seedExercises, listExercises } from '../db/exerciseRepo'
import { getActiveProfile } from '../db/profileRepo'
import { listSets } from '../db/workoutRepo'
import GymScreen from './GymScreen'

vi.mock('../components/RepCounterPanel', () => ({
  default: ({ onSaveSet }: { onSaveSet: (reps: number) => void }) => (
    <button type="button" onClick={() => onSaveSet(7)}>mock save set</button>
  ),
}))

const DATE = '2026-11-01'
const engine = { isAvailable: () => false, listen: async () => '' }

async function setup() {
  const db = new GymDb(`t-${newId()}`)
  await seedExercises(db)
  const profile = await getActiveProfile(db)
  const bench = (await listExercises(db)).find((e) => e.name === 'Flat barbell bench press')!
  render(<GymScreen db={db} profile={profile} date={DATE} engine={engine} onBack={() => {}} />)
  await screen.findByRole('option', { name: 'Flat barbell bench press' })
  return { db, profile, bench }
}

test('saving a counted set uses the selected exercise and typed weight', async () => {
  const { db, profile, bench } = await setup()
  await userEvent.selectOptions(screen.getByLabelText('Exercise'), bench.id)
  await userEvent.type(screen.getByLabelText('Weight (kg)'), '45')
  await userEvent.click(screen.getByRole('button', { name: 'mock save set' }))
  expect(await screen.findByTestId('set-row-1')).toHaveTextContent('45 kg × 7')
  const saved = await listSets(db, profile.id, DATE)
  expect(saved).toHaveLength(1)
  expect(saved[0]).toMatchObject({ exerciseId: bench.id, weightKg: 45, reps: 7 })
})

test('no exercise selected shows an error and saves nothing', async () => {
  const { db, profile } = await setup()
  await userEvent.click(screen.getByRole('button', { name: 'mock save set' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(/exercise/i)
  expect(await listSets(db, profile.id, DATE)).toHaveLength(0)
})

test('invalid weight shows an error and saves nothing', async () => {
  const { db, profile, bench } = await setup()
  await userEvent.selectOptions(screen.getByLabelText('Exercise'), bench.id)
  await userEvent.click(screen.getByRole('button', { name: 'mock save set' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(/weight/i)
  expect(await listSets(db, profile.id, DATE)).toHaveLength(0)
})

test('keeps the screen awake while open and releases on unmount', async () => {
  const release = vi.fn(async () => {})
  const request = vi.fn(async () => ({ release }))
  vi.stubGlobal('navigator', { ...navigator, wakeLock: { request } })
  const db = new GymDb(`t-${newId()}`)
  await seedExercises(db)
  const profile = await getActiveProfile(db)
  const { unmount } = render(<GymScreen db={db} profile={profile} date={DATE} engine={engine} onBack={() => {}} />)
  await screen.findByRole('option', { name: 'Flat barbell bench press' })
  expect(request).toHaveBeenCalledWith('screen')
  unmount()
  await vi.waitFor(() => expect(release).toHaveBeenCalled())
  vi.unstubAllGlobals()
})

test('double-clicking save on a counted set saves once', async () => {
  const { db, profile, bench } = await setup()
  await userEvent.selectOptions(screen.getByLabelText('Exercise'), bench.id)
  await userEvent.type(screen.getByLabelText('Weight (kg)'), '45')
  const btn = screen.getByRole('button', { name: 'mock save set' })
  await userEvent.dblClick(btn)
  await screen.findByTestId('set-row-1')
  expect(await listSets(db, profile.id, DATE)).toHaveLength(1)
})
