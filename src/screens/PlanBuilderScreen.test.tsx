import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { openDb } from '../db/db'
import { getActiveProfile } from '../db/profileRepo'
import { listRoutines } from '../db/routineRepo'
import { activeProgram } from '../db/programRepo'
import PlanBuilderScreen from './PlanBuilderScreen'

let n = 0
async function setup() {
  const db = openDb(`t-plan-${Date.now()}-${n++}`)
  const profile = await getActiveProfile(db)
  const onDone = vi.fn()
  render(<PlanBuilderScreen db={db} profile={profile} onCancel={() => {}} onDone={onDone} />)
  return { db, profile, onDone }
}

test('needs a name, then builds routines and an active program', async () => {
  const { db, profile, onDone } = await setup()
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Plan name'), 'Summer plan')
  await userEvent.selectOptions(screen.getByLabelText('Training days per week'), '2')
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(screen.getByRole('heading', { name: 'What is each day?' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  // day 1 needs an exercise
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  for (let day = 0; day < 2; day++) {
    await userEvent.type(screen.getByLabelText(/Search|Add exercise/i), 'bench')
    await userEvent.click((await screen.findAllByRole('button', { name: /^Add / }))[0])
    await userEvent.click(screen.getByRole('button', { name: day === 1 ? 'Save plan' : 'Next' }))
  }
  await waitFor(() => expect(onDone).toHaveBeenCalled())
  const routines = await listRoutines(db, profile.id)
  expect(routines).toHaveLength(2)
  expect(routines[0].name).toMatch(/^Summer plan: /)
  expect((await activeProgram(db, profile.id))?.weeks).toBe(8)
})
