import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { newId, openDb } from '../db/db'
import { getActiveProfile } from '../db/profileRepo'
import { copyTemplate } from '../db/routineRepo'
import { addSet } from '../db/workoutRepo'
import { toDateKey } from '../lib/dateKey'
import TrainCard from './TrainCard'

let n = 0
async function setup() {
  const db = openDb(`t-train-${Date.now()}-${n++}`)
  const profile = await getActiveProfile(db)
  return { db, profile }
}

test('shows an empty state with a link to routines when there are none', async () => {
  const { db, profile } = await setup()
  const open = vi.fn()
  render(<TrainCard db={db} profile={profile} onStart={() => {}} onOpenRoutines={open} />)
  expect(await screen.findByText(/Add a routine/)).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '0 week streak' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Browse routines' }))
  expect(open).toHaveBeenCalled()
})

test('shows the next routine with its first three exercises and starts it', async () => {
  const { db, profile } = await setup()
  const [first] = await copyTemplate(db, profile.id, 'upper-lower-4')
  const start = vi.fn()
  render(<TrainCard db={db} profile={profile} onStart={start} />)
  expect(await screen.findByText(first.name)).toBeInTheDocument()
  expect(screen.getAllByRole('listitem').filter((li) => /sets/.test(li.textContent ?? '')).length).toBe(3)
  await userEvent.click(screen.getByRole('button', { name: 'Show 2 more' }))
  expect(screen.getAllByRole('listitem').filter((li) => /sets/.test(li.textContent ?? '')).length).toBe(5)
  await userEvent.click(screen.getByRole('button', { name: 'Start workout' }))
  expect(start).toHaveBeenCalledWith(first.id)
})

test('a set logged today lights today and starts a one week streak', async () => {
  const { db, profile } = await setup()
  await addSet(db, profile.id, toDateKey(new Date()), `ex-${newId()}`, 50, 5)
  render(<TrainCard db={db} profile={profile} onStart={() => {}} />)
  expect(await screen.findByRole('heading', { name: '1 week streak' })).toBeInTheDocument()
  expect(screen.getAllByLabelText(/trained/).length).toBe(1)
})
