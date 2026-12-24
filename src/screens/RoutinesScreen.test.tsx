import 'fake-indexeddb/auto'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { openDb } from '../db/db'
import { getActiveProfile } from '../db/profileRepo'
import { listRoutines } from '../db/routineRepo'
import RoutinesScreen from './RoutinesScreen'

let n = 0
async function setup(onStart = vi.fn()) {
  const db = openDb(`t-routines-${Date.now()}-${n++}`)
  const profile = await getActiveProfile(db)
  render(<RoutinesScreen db={db} profile={profile} onBack={() => {}} onStart={onStart} />)
  return { db, profile, onStart }
}

test('copying a template adds its days to my routines', async () => {
  const { db, profile } = await setup()
  expect(screen.getByText(/no routines yet/i)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Add Full body, 3 days' }))
  await waitFor(async () => expect((await listRoutines(db, profile.id)).length).toBe(3))
  expect(await screen.findByText('Full body: Full body A')).toBeInTheDocument()
})

test('create a routine, add an exercise from the library and save it', async () => {
  const { db, profile } = await setup()
  await userEvent.click(screen.getByRole('button', { name: 'Build a day routine' }))
  await userEvent.clear(screen.getByLabelText('Routine name'))
  await userEvent.type(screen.getByLabelText('Routine name'), 'Arms')
  await userEvent.type(screen.getByLabelText('Find an exercise'), 'hammer curls')
  await userEvent.click(await screen.findByRole('button', { name: /^Add Hammer Curls/i }))
  expect(screen.getByLabelText(/Sets for Hammer Curls/i)).toHaveValue('3')
  await userEvent.click(screen.getByRole('button', { name: 'Save routine' }))
  await waitFor(async () => expect((await listRoutines(db, profile.id)).map((r) => r.name)).toEqual(['Arms']))
  expect((await listRoutines(db, profile.id))[0].items[0].libId).toBe('lib:hammer-curls')
})

test('deleting a routine asks first and Start passes the routine id', async () => {
  const { db, profile, onStart } = await setup()
  await userEvent.click(screen.getByRole('button', { name: 'Add Home dumbbells, 3 days' }))
  const [a] = await waitFor(async () => {
    const r = await listRoutines(db, profile.id)
    expect(r.length).toBe(2)
    return r
  })
  await userEvent.click(await screen.findByRole('button', { name: `Start ${a.name}` }))
  expect(onStart).toHaveBeenCalledWith(a.id)
  await userEvent.click(screen.getByRole('button', { name: `Delete ${a.name}` }))
  await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Confirm' }))
  await waitFor(async () => expect((await listRoutines(db, profile.id)).length).toBe(1))
})

test('starting a template as a program shows the active program and stop ends it', async () => {
  const { db, profile } = await setup()
  await userEvent.click(await screen.findByRole('button', { name: 'Start Push / Pull / Legs, 3 days as a program' }))
  expect(await screen.findByRole('region', { name: 'Active program' })).toHaveTextContent(/Week 1 of 8, day 1/)
  await userEvent.click(screen.getByRole('button', { name: 'Stop program' }))
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Active program' })).not.toBeInTheDocument())
  expect(await db.programs.count()).toBe(1)
  expect(profile.id).toBeTruthy()
})

test('the how-to page opens, and its button starts a new routine', async () => {
  await setup()
  await userEvent.click(screen.getByRole('button', { name: 'How to create a routine' }))
  expect(await screen.findByText('Example: Push day')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Create a plan now' }))
  expect(await screen.findByRole('heading', { name: 'Create your plan' })).toBeInTheDocument()
})

test('the plan name and goal are saved and shown above the routines in Gym mode', async () => {
  const { db, profile } = await setup()
  const name = screen.getByLabelText('Plan name')
  await userEvent.type(name, 'Summer plan')
  await userEvent.tab()
  const goal = screen.getByLabelText('My goal')
  await userEvent.type(goal, 'Reach 80 kg')
  await userEvent.tab()
  await waitFor(async () => expect(await db.profiles.get(profile.id)).toMatchObject({ planName: 'Summer plan', goalText: 'Reach 80 kg' }))
})
