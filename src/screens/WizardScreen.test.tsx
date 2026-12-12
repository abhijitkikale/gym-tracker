import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { openDb } from '../db/db'
import { getActiveProfile } from '../db/profileRepo'
import { activeProgram } from '../db/programRepo'
import WizardScreen from './WizardScreen'

let n = 0
async function setup() {
  const db = openDb(`t-wizard-${Date.now()}-${n++}`)
  const profile = await getActiveProfile(db)
  const onDone = vi.fn()
  render(<WizardScreen db={db} profile={profile} onDone={onDone} />)
  return { db, profile, onDone }
}
const next = () => userEvent.click(screen.getByRole('button', { name: 'Next' }))

test('skipping marks the profile as set up and changes nothing else', async () => {
  const { db, profile, onDone } = await setup()
  await userEvent.click(screen.getByRole('button', { name: 'Skip set-up' }))
  await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
  const saved = await db.profiles.get(profile.id)
  expect(saved?.onboarded).toBe(true)
  expect(saved?.weightUnit).toBe('kg')
  expect(await db.bodyReadings.count()).toBe(0)
})

test('rejects an impossible height and keeps the user on the step', async () => {
  await setup()
  await next(); await next(); await next(); await next(); await next() // intro, name, sex, year, units
  await userEvent.type(screen.getByLabelText(/Height/), '5')
  await next()
  expect(await screen.findByRole('alert')).toHaveTextContent(/realistic height/)
  expect(screen.getByRole('heading', { name: 'Height and weight' })).toBeInTheDocument()
})

test('a full run saves the answers, the first weight and starts the suggested program', async () => {
  const { db, profile, onDone } = await setup()
  await next() // intro
  await userEvent.type(screen.getByLabelText('Name or nickname'), 'Asha'); await next()
  await userEvent.click(screen.getByRole('button', { name: 'Female' })); await next()
  await userEvent.type(screen.getByLabelText('Birth year'), '1990'); await next()
  await next() // units
  await userEvent.type(screen.getByLabelText(/Height/), '170')
  await userEvent.type(screen.getByLabelText(/Weight/), '65'); await next(); await next() // body, measures
  await userEvent.click(screen.getByRole('button', { name: 'Build muscle' })); await next()
  await userEvent.click(screen.getByRole('button', { name: 'Intermediate' })); await next()
  await userEvent.click(screen.getByRole('button', { name: '4' })); await next()
  await userEvent.click(screen.getByRole('button', { name: 'Full gym' })); await next()
  await next() // injuries
  expect(await screen.findByText(/Upper \/ Lower, 4 days/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Choose Upper / Lower, 4 days' }))
  await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
  const saved = await db.profiles.get(profile.id)
  expect(saved).toMatchObject({ name: 'Asha', sex: 'female', birthYear: 1990, heightCm: 170, level: 'intermediate', daysPerWeek: 4, weeklyTarget: 4, onboarded: true })
  expect((await db.bodyReadings.toArray())[0]).toMatchObject({ part: 'weight', value: 65 })
  expect((await activeProgram(db, profile.id))?.templateId).toBe('upper-lower-4')
})

test('the result page offers three plans, your own plan and skip', async () => {
  const { db, profile, onDone } = await setup()
  await next()
  await userEvent.type(screen.getByLabelText('Name or nickname'), 'Asha'); await next()
  await userEvent.click(screen.getByRole('button', { name: 'Female' })); await next()
  await userEvent.type(screen.getByLabelText('Birth year'), '1990'); await next()
  await next()
  await userEvent.type(screen.getByLabelText(/Height/), '170')
  await userEvent.type(screen.getByLabelText(/Weight/), '65'); await next(); await next() // body, measures
  await userEvent.click(screen.getByRole('button', { name: 'Build muscle' }))
  await userEvent.click(screen.getByRole('button', { name: 'Lose fat' })); await next()
  await userEvent.click(screen.getByRole('button', { name: 'Intermediate' })); await next()
  await userEvent.click(screen.getByRole('button', { name: '4' })); await next()
  await userEvent.click(screen.getByRole('button', { name: 'Full gym' })); await next()
  await next()
  expect(await screen.findAllByRole('button', { name: /^Choose / })).toHaveLength(3)
  expect(screen.getByRole('button', { name: 'Create my own plan' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /Skip/ }))
  await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
  expect(await activeProgram(db, profile.id)).toBeFalsy()
})

test('resumes where it was after the page is reloaded, and forgets the draft when skipped', async () => {
  localStorage.removeItem('gym.wizardDraft')
  const db = openDb(`t-wizard-draft-${Date.now()}`)
  const profile = await getActiveProfile(db)
  const first = render(<WizardScreen db={db} profile={profile} onDone={vi.fn()} persist />)
  await next(); await userEvent.type(screen.getByLabelText(/name/i), 'Asha'); await next()
  first.unmount() // the phone locked and the page was reloaded
  const onDone = vi.fn()
  render(<WizardScreen db={db} profile={profile} onDone={onDone} persist />)
  expect(screen.getByRole('heading', { name: /sex|male|female/i })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Skip set-up' }))
  await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
  expect(localStorage.getItem('gym.wizardDraft')).toBeNull()
})

test('equipment has a mixed option and injuries has None', async () => {
  await setup()
  for (let k = 0; k < 10; k++) await next()
  await userEvent.click(screen.getByRole('button', { name: 'Mixed: gym and home' }))
  expect(screen.getByRole('button', { name: 'Mixed: gym and home' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: 'Full gym' })).toHaveAttribute('aria-pressed', 'false')
  await next()
  await userEvent.click(screen.getByRole('button', { name: 'Knee' }))
  expect(screen.getByRole('button', { name: 'None' })).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(screen.getByRole('button', { name: 'None' }))
  expect(screen.getByRole('button', { name: 'Knee' })).toHaveAttribute('aria-pressed', 'false')
})

test('measurements and health are optional, saved when filled, and checked', async () => {
  const { db } = await setup()
  for (let k = 0; k < 5; k++) await next() // up to units
  await next() // body
  expect(screen.getByRole('heading', { name: 'Measurements and health' })).toBeInTheDocument()
  expect(screen.queryByLabelText(/Waist/)).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Add body measurements' }))
  await userEvent.click(screen.getByRole('button', { name: 'Add health readings' }))
  await userEvent.type(screen.getByLabelText(/Waist/), '80')
  await userEvent.type(screen.getByLabelText(/top number/), '120')
  await next()
  expect(await screen.findByRole('alert')).toHaveTextContent(/blood pressure/)
  await userEvent.type(screen.getByLabelText(/bottom number/), '80')
  await userEvent.type(screen.getByLabelText(/Pulse/), '70')
  await userEvent.type(screen.getByLabelText(/Fasting blood sugar/), '95')
  await next()
  expect(screen.getByRole('heading', { name: 'Your goals' })).toBeInTheDocument()
  for (let k = 0; k < 5; k++) await next() // goals, level, days, equipment, injuries
  await userEvent.click(await screen.findByRole('button', { name: /Skip, no plan/ }))
  await vi.waitFor(async () => expect(await db.healthReadings.count()).toBe(2))
  expect((await db.bodyReadings.toArray()).find((r) => r.part === 'waist')?.value).toBe(80)
})
