import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { openDb } from '../db/db'
import { getActiveProfile, updateProfile } from '../db/profileRepo'
import ReminderCard from './ReminderCard'

test('shows nothing when reminders are off, and a weight reminder when on', async () => {
  const db = openDb(`t-rem-${Date.now()}`)
  const off = await getActiveProfile(db)
  const { container, rerender } = render(<ReminderCard db={db} profile={off} />)
  expect(container).toBeEmptyDOMElement()
  const on = await updateProfile(db, { reminders: { workout: false, days: [], weight: true } })
  rerender(<ReminderCard db={db} profile={on} />)
  expect(await screen.findByText(/Log your weight/)).toBeInTheDocument()
})
