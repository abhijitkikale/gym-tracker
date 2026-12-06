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
  await userEvent.type(screen.getByLabelText(/Weight/), '65'); await next()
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
  await userEvent.type(screen.getByLabelText(/Weight/), '65'); await next()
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
