import 'fake-indexeddb/auto'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import type { Profile } from '../db/types'
import { openDb } from '../db/db'
import { getActiveProfile } from '../db/profileRepo'
import { addSet } from '../db/workoutRepo'
import ProfileScreen from './ProfileScreen'

let n = 0
async function setup() {
  const db = openDb(`t-profile-${Date.now()}-${n++}`)
  const profile = await getActiveProfile(db)
  const onProfileChange = vi.fn()
  function Host() {
    const [p, setP] = useState<Profile>(profile)
    return <ProfileScreen db={db} profile={p} onBack={() => {}} onProfileChange={(x) => { onProfileChange(x); setP(x) }} />
  }
  render(<Host />)
  return { db, profile, onProfileChange }
}

test('shows zero lifetime stats for a new profile without NaN', async () => {
  await setup()
  const life = screen.getByRole('region', { name: 'Lifetime' })
  expect(await within(life).findByText('Workouts: 0')).toBeInTheDocument()
  expect(document.body.textContent).not.toMatch(/NaN/)
})

test('counts logged workouts', async () => {
  const db = openDb(`t-profile-${Date.now()}-${n++}`)
  const profile = await getActiveProfile(db)
  await addSet(db, profile.id, '2026-11-01', 'chest-bench-press', 60, 5)
  render(<ProfileScreen db={db} profile={profile} onBack={() => {}} onProfileChange={() => {}} />)
  expect(await screen.findByText('Workouts: 1')).toBeInTheDocument()
  expect(screen.getByText('Volume lifted: 300 kg')).toBeInTheDocument()
})

test('theme, reminders and name are saved to the profile', async () => {
  const { db, profile, onProfileChange } = await setup()
  await userEvent.selectOptions(screen.getByLabelText('Theme'), 'light')
  await vi.waitFor(async () => expect((await db.profiles.get(profile.id))?.theme).toBe('light'))
  await userEvent.click(screen.getByLabelText(/Remind me on training days/))
  await userEvent.click(await screen.findByRole('button', { name: 'Mon' }))
  await vi.waitFor(async () => expect((await db.profiles.get(profile.id))?.reminders).toMatchObject({ workout: true }))
  const nameBox = screen.getByLabelText('Name')
  await userEvent.clear(nameBox)
  await userEvent.type(nameBox, 'Abhijit')
  await userEvent.tab()
  await vi.waitFor(async () => expect((await db.profiles.get(profile.id))?.name).toBe('Abhijit'))
  expect(onProfileChange).toHaveBeenCalled()
})
