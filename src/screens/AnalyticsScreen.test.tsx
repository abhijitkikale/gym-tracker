import 'fake-indexeddb/auto'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { openDb } from '../db/db'
import { seedExercises } from '../db/exerciseRepo'
import { getActiveProfile } from '../db/profileRepo'
import { addSet } from '../db/workoutRepo'
import AnalyticsScreen from './AnalyticsScreen'

let n = 0
async function setup(withData: boolean) {
  const db = openDb(`t-analytics-${Date.now()}-${n++}`)
  await seedExercises(db)
  const profile = await getActiveProfile(db)
  if (withData) {
    const bench = (await db.exercises.toArray()).find((e) => e.name === 'Flat barbell bench press')!
    await addSet(db, profile.id, '2026-11-20', bench.id, 60, 8)
    await addSet(db, profile.id, '2026-12-08', bench.id, 65, 8)
  }
  render(<AnalyticsScreen db={db} profile={profile} onBack={() => {}} today="2026-12-09" />)
}

test('shows an empty state and no NaN when there are no sets', async () => {
  await setup(false)
  expect(await screen.findByText(/Log a workout and your analytics/)).toBeInTheDocument()
  expect(within(screen.getByRole('region', { name: 'Lifetime' })).getByText(/0 workouts · 0 kg lifted · 0 records/)).toBeInTheDocument()
  expect(document.body.textContent).not.toMatch(/NaN/)
  expect(screen.getByRole('button', { name: 'Export sets as CSV' })).toBeDisabled()
})

test('shows lifetime totals, records and a muscle table, and the range chips change the range totals', async () => {
  await setup(true)
  const life = await screen.findByRole('region', { name: 'Lifetime' })
  expect(await within(life).findByText(/2 workouts · 1000 kg lifted · 2 records/)).toBeInTheDocument()
  expect(screen.getByText(/Flat barbell bench press: best weight 65 kg/)).toBeInTheDocument()
  expect(screen.getByText(/Chest: 2 sets/)).toBeInTheDocument()
  const totals = screen.getByRole('region', { name: 'Range totals' })
  expect(within(totals).getByText(/2 workouts · 1000 kg lifted/)).toBeInTheDocument() // 30D keeps both
  await userEvent.click(screen.getByRole('button', { name: '7D' }))
  expect(within(totals).getByText(/1 workouts · 520 kg lifted/)).toBeInTheDocument() // 7D keeps only 8 Dec
  await userEvent.click(screen.getByRole('button', { name: 'All' }))
  expect(within(totals).getByText(/2 workouts · 1000 kg lifted/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Export sets as CSV' })).toBeEnabled()
})

test('the weekly report and 1RM chart are present', async () => {
  await setup(true)
  expect(await screen.findByRole('region', { name: 'Weekly report' })).toBeInTheDocument()
  expect(await screen.findByLabelText('Exercise')).toBeInTheDocument()
})
