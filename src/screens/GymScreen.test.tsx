import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { GymDb, newId } from '../db/db'
import { seedExercises, listExercises } from '../db/exerciseRepo'
import { getActiveProfile } from '../db/profileRepo'
import { addSet, listSets } from '../db/workoutRepo'
import type { SpeechEngine } from '../voice/speech'
import GymScreen from './GymScreen'

const DATE = '2026-11-01'

async function setup(engine: SpeechEngine) {
  const db = new GymDb(`t-${newId()}`)
  await seedExercises(db)
  const profile = await getActiveProfile(db)
  const bench = (await listExercises(db)).find((e) => e.name === 'Flat barbell bench press')!
  render(<GymScreen db={db} profile={profile} date={DATE} engine={engine} onBack={() => {}} />)
  await screen.findByRole('option', { name: 'Flat barbell bench press' })
  await userEvent.selectOptions(screen.getByLabelText('Exercise'), bench.id)
  return { db, profile, bench }
}

const engineSaying = (text: string | null): SpeechEngine => ({
  isAvailable: () => text !== null,
  listen: vi.fn(async () => text ?? ''),
})

test('a spoken set shows a confirmation and saves only after Confirm', async () => {
  const { db, profile } = await setup(engineSaying('first set sixty kilos ten reps'))
  await userEvent.click(screen.getByRole('button', { name: 'Speak set' }))
  expect(await screen.findByText(/60 kg/)).toBeInTheDocument()
  expect(screen.getByText(/10 reps/)).toBeInTheDocument()
  expect(await listSets(db, profile.id, DATE)).toHaveLength(0)
  await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  expect(await screen.findByTestId('set-row-1')).toBeInTheDocument()
  const saved = await listSets(db, profile.id, DATE)
  expect(saved).toHaveLength(1)
  expect(saved[0]).toMatchObject({ weightKg: 60, reps: 10, setNo: 1 })
})

test('an unparseable phrase opens an empty editable form and saves nothing', async () => {
  const { db, profile } = await setup(engineSaying('blah blah'))
  await userEvent.click(screen.getByRole('button', { name: 'Speak set' }))
  expect(await screen.findByText(/couldn't understand/i)).toBeInTheDocument()
  expect(screen.getByLabelText('Weight (kg)')).toHaveValue('')
  expect(screen.getByLabelText('Reps')).toHaveValue('')
  expect(await listSets(db, profile.id, DATE)).toHaveLength(0)
})

test('zero reps is rejected with an inline message', async () => {
  const { db, profile } = await setup(engineSaying('x'))
  await userEvent.type(screen.getByLabelText('Weight (kg)'), '50')
  await userEvent.type(screen.getByLabelText('Reps'), '0')
  await userEvent.click(screen.getByRole('button', { name: 'Add set' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(/reps/i)
  expect(await listSets(db, profile.id, DATE)).toHaveLength(0)
})

test('with no speech support the microphone button is hidden and typing works', async () => {
  const { db, profile } = await setup(engineSaying(null))
  expect(screen.queryByRole('button', { name: 'Speak set' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Say exercise' })).toBeNull()
  await userEvent.type(screen.getByLabelText('Weight (kg)'), '50')
  await userEvent.type(screen.getByLabelText('Reps'), '8')
  await userEvent.click(screen.getByRole('button', { name: 'Add set' }))
  expect(await screen.findByTestId('set-row-1')).toBeInTheDocument()
  expect((await listSets(db, profile.id, DATE))[0]).toMatchObject({ weightKg: 50, reps: 8 })
  expect(screen.getByTestId('rep-counter-slot')).toBeInTheDocument()
})

test('a spoken set number that differs from the automatic one is shown and honoured', async () => {
  const { db, profile, bench } = await setup(engineSaying('first set sixty kilos ten reps'))
  await addSet(db, profile.id, DATE, bench.id, 50, 10)
  await addSet(db, profile.id, DATE, bench.id, 55, 10)
  await userEvent.click(screen.getByRole('button', { name: 'Speak set' }))
  expect(await screen.findByTestId('pending')).toHaveTextContent('set 1:')
  await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await screen.findByText(/Set 3:/)
  const rows = await listSets(db, profile.id, DATE)
  expect(rows.map((r) => [r.setNo, r.weightKg])).toEqual([[1, 60], [2, 50], [3, 55]])
})

test('double-clicking Confirm saves the spoken set once', async () => {
  const { db, profile } = await setup(engineSaying('first set sixty kilos ten reps'))
  await userEvent.click(screen.getByRole('button', { name: 'Speak set' }))
  await userEvent.dblClick(await screen.findByRole('button', { name: 'Confirm' }))
  await screen.findByTestId('set-row-1')
  expect(await listSets(db, profile.id, DATE)).toHaveLength(1)
})

test('the voice sheet lists what to say, shows what was heard and cannot save anything unconfirmed', async () => {
  const { db, profile } = await setup(engineSaying('sixty ten'))
  await userEvent.click(screen.getByRole('button', { name: 'Speak set' }))
  const sheet = await screen.findByRole('dialog', { name: 'Voice help' })
  expect(sheet).toHaveTextContent('"60 kilos 10 reps"')
  expect(sheet).toHaveTextContent('20 kg for 12')
  expect(sheet).toHaveTextContent('I heard: sixty ten')
  expect(sheet).toHaveTextContent(/couldn't understand/i)
  expect(await listSets(db, profile.id, DATE)).toHaveLength(0)
  await userEvent.click(screen.getByRole('button', { name: 'Type instead' }))
  expect(screen.queryByRole('dialog', { name: 'Voice help' })).toBeNull()
})

test('Try again listens again; a clear phrase closes the sheet and asks for confirmation', async () => {
  const listen = vi.fn().mockResolvedValueOnce('sixty ten').mockResolvedValue('20 kg for 12')
  await setup({ isAvailable: () => true, listen })
  await userEvent.click(screen.getByRole('button', { name: 'Speak set' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
  expect(await screen.findByTestId('pending')).toHaveTextContent('20 kg × 12 reps')
  expect(screen.queryByRole('dialog', { name: 'Voice help' })).toBeNull()
})

test('a half-clear phrase prefills only the clear field', async () => {
  await setup(engineSaying('sixty kilos'))
  await userEvent.click(screen.getByRole('button', { name: 'Speak set' }))
  await screen.findByText(/I heard: sixty kilos/)
  await userEvent.click(screen.getByRole('button', { name: 'Type instead' }))
  expect(screen.getByLabelText('Weight (kg)')).toHaveValue('60')
  expect(screen.getByLabelText('Reps')).toHaveValue('')
})

test('the sheet shows a listening status and a failure when nothing is heard', async () => {
  let reject: (e: Error) => void = () => {}
  const listen = vi.fn(() => new Promise<string>((_, rj) => (reject = rj)))
  await setup({ isAvailable: () => true, listen })
  await userEvent.click(screen.getByRole('button', { name: 'Speak set' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Listening...')
  reject(new Error('no-speech'))
  expect(await screen.findByText(/couldn't hear anything/i)).toBeInTheDocument()
})

test('the exercise sheet gives examples and shows the heard text when no match', async () => {
  await setup(engineSaying('zzzz qqqq'))
  await userEvent.click(screen.getByRole('button', { name: 'Say exercise' }))
  const sheet = await screen.findByRole('dialog', { name: 'Voice help' })
  expect(sheet).toHaveTextContent('"bench press"')
  expect(sheet).toHaveTextContent('"lat pulldown"')
  expect(sheet).toHaveTextContent('I heard: zzzz qqqq')
})

test('Walk or run opens the tracker callback', async () => {
  const db = new GymDb(`t-${newId()}`)
  await seedExercises(db)
  const profile = await getActiveProfile(db)
  const onOpenWalk = vi.fn()
  render(<GymScreen db={db} profile={profile} date={DATE} onBack={() => {}} onOpenWalk={onOpenWalk} />)
  await userEvent.click(screen.getByRole('button', { name: 'Walk or run' }))
  expect(onOpenWalk).toHaveBeenCalled()
})
