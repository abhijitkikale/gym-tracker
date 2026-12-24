import 'fake-indexeddb/auto'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { PRIVACY_VERSION } from './components/PrivacyNotice'
import { GymDb, newId } from './db/db'
import { toDateKey } from './lib/dateKey'

test('renders four tabs and switches screens', async () => {
  render(<App db={new GymDb(`t-${newId()}`)} />)
  for (const name of ['Today', 'Progress', 'Health', 'More']) {
    expect(screen.getByRole('button', { name })).toBeInTheDocument()
  }
  expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-current', 'page')
  await userEvent.click(screen.getByRole('button', { name: 'Health' }))
  expect(screen.getByRole('heading', { name: 'Health' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Health' })).toHaveAttribute('aria-current', 'page')
})

test('tapping a calendar date opens gym mode and keeps the Progress tab highlighted', async () => {
  render(<App db={new GymDb(`t-${newId()}`)} />)
  await userEvent.click(screen.getByRole('button', { name: 'Progress' }))
  await userEvent.click(await screen.findByTestId(`day-${toDateKey(new Date())}`))
  await userEvent.click(await screen.findByRole('button', { name: 'Log workout for this day' }))
  expect(await screen.findByTestId('rep-counter-slot')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Progress' })).toHaveAttribute('aria-current', 'page')
})

test('More tab opens Body sizes and Back returns', async () => {
  render(<App db={new GymDb(`t-${newId()}`)} />)
  await userEvent.click(screen.getByRole('button', { name: 'More' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Body sizes' }))
  expect(await screen.findByRole('heading', { name: 'Body sizes' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(screen.getByRole('button', { name: 'Body sizes' })).toBeInTheDocument()
})

test('backup reminder shows when never backed up, Later hides it', async () => {
  localStorage.setItem('gym.firstSeen', String(Date.now() - 5 * 86_400_000))
  localStorage.removeItem('gym.backupAsked')
  render(<App db={new GymDb(`t-${newId()}`)} />)
  expect(await screen.findByRole('dialog', { name: 'Backup reminder' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Later' }))
  expect(screen.queryByRole('dialog', { name: 'Backup reminder' })).not.toBeInTheDocument()
})

test('Back up now in the daily reminder makes the backup itself', async () => {
  localStorage.setItem('gym.firstSeen', String(Date.now() - 5 * 86_400_000))
  localStorage.removeItem('gym.backupAsked')
  const createObjectURL = vi.fn(() => 'blob:x')
  Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() })
  render(<App db={new GymDb(`t-${newId()}`)} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Back up now' }))
  expect(await screen.findByText(/Backup saved|Could not/)).toHaveTextContent(/Backup saved/)
  expect(createObjectURL).toHaveBeenCalled()
})

test('Later hides the reminder for the rest of the day', async () => {
  localStorage.setItem('gym.firstSeen', String(Date.now() - 5 * 86_400_000))
  localStorage.removeItem('gym.backupAsked')
  const first = render(<App db={new GymDb(`t-${newId()}`)} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Later' }))
  first.unmount()
  render(<App db={new GymDb(`t-${newId()}`)} />)
  await screen.findByRole('button', { name: 'Start a walk' })
  expect(screen.queryByRole('dialog', { name: 'Backup reminder' })).not.toBeInTheDocument()
})

test('Start a walk on Today opens the tracker and Back returns to Today', async () => {
  render(<App db={new GymDb(`t-${newId()}`)} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Start a walk' }))
  expect(await screen.findByRole('button', { name: 'Start' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(await screen.findByRole('button', { name: 'Start a walk' })).toBeInTheDocument()
})

test('Walk or run in gym mode opens the tracker and Back returns to gym mode', async () => {
  render(<App db={new GymDb(`t-${newId()}`)} />)
  await userEvent.click(screen.getByRole('button', { name: 'Progress' }))
  await userEvent.click(await screen.findByTestId(`day-${toDateKey(new Date())}`))
  await userEvent.click(await screen.findByRole('button', { name: 'Log workout for this day' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Walk or run' }))
  expect(await screen.findByRole('button', { name: 'Start' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(await screen.findByTestId('rep-counter-slot')).toBeInTheDocument()
})

describe('first-launch privacy screen', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('gym.installAsked', '1')
  })

  test('shows after the splash, needs I understand, then is remembered', async () => {
    const { unmount } = render(<App db={new GymDb(`t-${newId()}`)} splash privacy />)
    expect(screen.queryByRole('dialog', { name: 'Your data stays on your phone' })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Tap to start' }))
    const gate = await screen.findByRole('dialog', { name: 'Your data stays on your phone' })
    expect(within(gate).getByRole('heading', { name: 'Good to know' })).toBeInTheDocument()
    expect(gate).toHaveTextContent('By continuing you agree to how this app works as described above.')
    expect(localStorage.getItem('privacyAcceptedV1')).toBeNull()
    await userEvent.click(within(gate).getByRole('button', { name: 'I understand' }))
    expect(screen.queryByRole('dialog', { name: 'Your data stays on your phone' })).toBeNull()
    expect(localStorage.getItem('privacyAcceptedV1')).toBe(String(PRIVACY_VERSION))
    unmount()
    render(<App db={new GymDb(`t-${newId()}`)} privacy />)
    expect(screen.queryByRole('dialog', { name: 'Your data stays on your phone' })).toBeNull()
  })

  test('shows again when the stored version is older than the notice version', () => {
    localStorage.setItem('privacyAcceptedV1', String(PRIVACY_VERSION - 1))
    render(<App db={new GymDb(`t-${newId()}`)} privacy />)
    expect(screen.getByRole('dialog', { name: 'Your data stays on your phone' })).toBeInTheDocument()
  })

  test('is skipped by default', () => {
    render(<App db={new GymDb(`t-${newId()}`)} />)
    expect(screen.queryByRole('dialog', { name: 'Your data stays on your phone' })).toBeNull()
  })
})

beforeEach(() => localStorage.setItem('gym.installAsked', '1'))

test('a new profile sees the set-up guide, and skipping lands on Today; existing data skips it', async () => {
  render(<App wizard db={new GymDb(`t-${newId()}`)} />)
  expect(await screen.findByRole('region', { name: 'Set-up guide' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Skip set-up' }))
  expect(await screen.findByRole('heading', { name: 'Today', level: 1 })).toBeVisible()
  expect(screen.queryByRole('region', { name: 'Set-up guide' })).not.toBeInTheDocument()
})

test('a profile that already has data never sees the set-up guide', async () => {
  const db = new GymDb(`t-${newId()}`)
  await db.workouts.add({ id: newId(), profileId: 'p', date: '2026-01-01' })
  render(<App wizard db={db} />)
  expect(await screen.findByRole('heading', { name: 'Today', level: 1 })).toBeVisible()
  expect(screen.queryByRole('region', { name: 'Set-up guide' })).not.toBeInTheDocument()
})

test('the ? button opens page help and the full guide is reachable', async () => {
  render(<App db={new GymDb(`t-${newId()}`)} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Help for this page' }))
  const dlg = await screen.findByRole('dialog', { name: 'Help: Today' })
  await userEvent.click(within(dlg).getByRole('button', { name: 'Open the full guide' }))
  expect(await screen.findByRole('heading', { name: 'User guide' })).toBeInTheDocument()
  expect(screen.getByText('Routines and programs')).toBeInTheDocument()
})

test('the welcome guide shows once on first launch', async () => {
  localStorage.removeItem('gym.guideSeen')
  const db = new GymDb(`t-${newId()}`)
  await db.workouts.add({ id: newId(), profileId: 'p', date: '2026-01-01' })
  const { unmount } = render(<App wizard db={db} />)
  const dlg = await screen.findByRole('dialog', { name: 'Welcome guide' })
  await userEvent.click(within(dlg).getByRole('button', { name: 'Got it' }))
  expect(screen.queryByRole('dialog', { name: 'Welcome guide' })).not.toBeInTheDocument()
  unmount()
  render(<App wizard db={db} />)
  expect(await screen.findByRole('heading', { name: 'Today', level: 1 })).toBeVisible()
  expect(screen.queryByRole('dialog', { name: 'Welcome guide' })).not.toBeInTheDocument()
})

test('Reset all data needs DELETE typed, then deletes everything and offers the set-up guide', async () => {
  const db = new GymDb(`t-${newId()}`)
  await db.workouts.add({ id: newId(), profileId: 'p', date: '2026-01-01' })
  render(<App wizard db={db} />)
  await userEvent.click(await screen.findByRole('button', { name: 'More' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Settings' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Reset all data' }))
  const go = screen.getByRole('button', { name: 'Delete everything' })
  expect(go).toBeDisabled()
  await userEvent.type(screen.getByLabelText('Type DELETE to confirm'), 'DELETE')
  await userEvent.click(go)
  expect(await screen.findByRole('region', { name: 'Set-up guide' })).toBeInTheDocument()
  expect(await db.workouts.count()).toBe(0)
})

test('the first open offers the home-screen install before anything else, and asks only once', async () => {
  localStorage.removeItem('gym.installAsked')
  const db = new GymDb(`t-${newId()}`)
  await db.workouts.add({ id: newId(), profileId: 'p', date: '2026-01-01' })
  const { unmount } = render(<App wizard db={db} />)
  const dlg = await screen.findByRole('dialog', { name: 'Add to home screen' })
  expect(screen.queryByRole('dialog', { name: 'Welcome guide' })).not.toBeInTheDocument()
  await userEvent.click(within(dlg).getByRole('button', { name: 'Computer or other' }))
  await userEvent.click(within(dlg).getByRole('button', { name: 'Continue in the browser' }))
  expect(await screen.findByRole('dialog', { name: 'Welcome guide' })).toBeInTheDocument()
  unmount()
  render(<App wizard db={db} />)
  expect(await screen.findByRole('heading', { name: 'Today', level: 1 })).toBeVisible()
  expect(screen.queryByRole('dialog', { name: 'Add to home screen' })).not.toBeInTheDocument()
})

test('a brand-new user is not nagged to back up on the first day', async () => {
  localStorage.removeItem('gym.firstSeen')
  render(<App db={new GymDb(`t-${newId()}`)} />)
  await screen.findByRole('heading', { name: 'Today' })
  expect(screen.queryByRole('dialog', { name: 'Backup reminder' })).not.toBeInTheDocument()
})
