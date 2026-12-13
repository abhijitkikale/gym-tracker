import 'fake-indexeddb/auto'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { openDb } from '../db/db'
import { seedExercises } from '../db/exerciseRepo'
import { getActiveProfile } from '../db/profileRepo'
import { DISCLAIMER } from '../data/precautions'
import ExerciseLibraryScreen from './ExerciseLibraryScreen'

let n = 0
async function setup(onUse = vi.fn()) {
  const db = openDb(`t-lib-${Date.now()}-${n++}`)
  await seedExercises(db)
  const profile = await getActiveProfile(db)
  render(<ExerciseLibraryScreen db={db} profile={profile} onBack={() => {}} onUse={onUse} />)
  await waitFor(() => expect(screen.getByText(/^\d+ exercises$/)).toBeInTheDocument())
  await waitFor(() => expect(Number(screen.getByText(/^\d+ exercises$/).textContent!.split(' ')[0])).toBeGreaterThan(600))
  return { db, onUse }
}

test('search finds library exercises by name', async () => {
  await setup()
  await userEvent.type(screen.getByLabelText('Search'), 'barbell deadlift')
  expect(await screen.findByRole('button', { name: /^Barbell Deadlift/i })).toBeInTheDocument()
})

test('body part dropdown has the same list as the body map and narrows the list', async () => {
  await setup()
  const select = screen.getByLabelText('Body part')
  const chips = within(screen.getByRole('group', { name: 'Muscles' })).getAllByRole('button').map((b) => b.textContent)
  const options = within(select).getAllByRole('option').map((o) => o.textContent)
  for (const c of chips) expect(options).toContain(c)
  const count = () => Number(screen.getByText(/^\d+ exercises$/).textContent!.split(' ')[0])
  const before = count()
  await userEvent.selectOptions(select, 'calves')
  expect(count()).toBeLessThan(before)
  expect(count()).toBeGreaterThan(0)
})

test('switching between body map and dropdown keeps showing exercises', async () => {
  await setup()
  const count = () => Number(screen.getByText(/^\d+ exercises$/).textContent!.split(' ')[0])
  await userEvent.selectOptions(screen.getByLabelText('Body part'), 'chest')
  expect(count()).toBeGreaterThan(0)
  await userEvent.click(within(screen.getByRole('group', { name: 'Muscles' })).getByRole('button', { name: 'Biceps' }))
  expect(count()).toBeGreaterThan(0)
  expect((screen.getByLabelText('Body part') as HTMLSelectElement).value).toBe('biceps')
  await userEvent.selectOptions(screen.getByLabelText('Body part'), 'lats')
  expect(count()).toBeGreaterThan(0)
  expect(screen.getByRole('button', { name: /Show biceps/ })).toBeInTheDocument()
})

test('detail shows steps, muscles and the disclaimer, and Use in workout creates the row', async () => {
  const { db, onUse } = await setup()
  await userEvent.type(screen.getByLabelText('Search'), 'barbell deadlift')
  await userEvent.click(await screen.findByRole('button', { name: /^Barbell Deadlift/i }))
  expect(await screen.findByText('How to do it')).toBeInTheDocument()
  expect(screen.getByText(DISCLAIMER)).toBeInTheDocument()
  expect(screen.getByText(/Primary muscles:/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'YouTube' })).toHaveAttribute('href', expect.stringContaining('youtube.com/results?search_query=Barbell'))
  await userEvent.type(screen.getByLabelText('Paste a YouTube link to keep it here'), 'https://example.com/x')
  await userEvent.click(screen.getByRole('button', { name: 'Save video link' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(/YouTube link/)
  await userEvent.clear(screen.getByLabelText('Paste a YouTube link to keep it here'))
  await userEvent.type(screen.getByLabelText('Paste a YouTube link to keep it here'), 'https://youtu.be/abc123DEF45')
  await userEvent.click(screen.getByRole('button', { name: 'Save video link' }))
  expect(await screen.findByRole('link', { name: 'My video' })).toHaveAttribute('href', 'https://youtu.be/abc123DEF45')
  expect((await db.exercises.where('libId').equals('lib:barbell-deadlift').first())?.videoUrl).toBe('https://youtu.be/abc123DEF45')
  await userEvent.click(screen.getByRole('button', { name: 'Use in workout' }))
  await waitFor(() => expect(onUse).toHaveBeenCalled())
  const id = onUse.mock.calls[0][0]
  expect((await db.exercises.get(id))?.libId).toBe('lib:barbell-deadlift')
})

test('history, records and charts tabs show empty states with no sets', async () => {
  await setup()
  await userEvent.type(screen.getByLabelText('Search'), 'barbell deadlift')
  await userEvent.click(await screen.findByRole('button', { name: /^Barbell Deadlift/i }))
  await userEvent.click(screen.getByRole('tab', { name: 'History' }))
  expect(screen.getByText(/No sets logged/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('tab', { name: 'Records' }))
  expect(screen.getByText(/No records yet/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('tab', { name: 'Charts' }))
  expect(screen.getByText(/Charts appear once/)).toBeInTheDocument()
})
