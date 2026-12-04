import 'fake-indexeddb/auto'
import { vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GymDb, newId } from '../db/db'
import { seedExercises } from '../db/exerciseRepo'
import { getActiveProfile, updateProfile } from '../db/profileRepo'
import MoreScreen from './MoreScreen'

async function setup(patch: Parameters<typeof updateProfile>[1] = {}) {
  const db = new GymDb(`t-${newId()}`)
  await getActiveProfile(db)
  await seedExercises(db)
  const profile = await updateProfile(db, patch)
  const onOpenHealth = vi.fn()
  render(<MoreScreen db={db} profile={profile} onOpenHealth={onOpenHealth} onRestored={() => {}} />)
  return { onOpenHealth }
}

test('lists entries; period calendar only for female; supplements disabled', async () => {
  await setup()
  expect(screen.getByRole('button', { name: 'Body sizes' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Exercise library' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Settings' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Period calendar' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Supplements/ })).toBeDisabled()
  expect(screen.getByText('Later')).toBeInTheDocument()
})

test('progress is the first menu entry and opens the progress screen', async () => {
  await setup()
  const buttons = screen.getAllByRole('button')
  expect(buttons[0]).toHaveAccessibleName('Progress')
  await userEvent.click(buttons[0])
  expect(await screen.findByRole('heading', { name: 'Progress' })).toBeInTheDocument()
})

test('period calendar switches to health tab for female', async () => {
  const { onOpenHealth } = await setup({ sex: 'female' })
  await userEvent.click(screen.getByRole('button', { name: 'Period calendar' }))
  expect(onOpenHealth).toHaveBeenCalled()
})

test('exercise library adds a custom exercise and rejects empty and duplicate', async () => {
  await setup()
  await userEvent.click(screen.getByRole('button', { name: 'Exercise library' }))
  expect(await screen.findByRole('heading', { name: 'Exercise library' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Add exercise' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(/name/i)
  await userEvent.selectOptions(screen.getByLabelText('Group'), 'chest')
  await userEvent.type(screen.getByLabelText('Exercise name'), 'Zottman Fly')
  await userEvent.click(screen.getByRole('button', { name: 'Add exercise' }))
  expect(await screen.findByText('Zottman Fly')).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Exercise name'), 'zottman fly')
  await userEvent.click(screen.getByRole('button', { name: 'Add exercise' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(/already exists/)
  await userEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(screen.getByRole('button', { name: 'Settings' })).toBeInTheDocument()
})

test('settings opens and Back returns', async () => {
  await setup()
  await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
  expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(screen.getByRole('button', { name: 'Body sizes' })).toBeInTheDocument()
})
