import 'fake-indexeddb/auto'
import { beforeEach, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GymDb, newId } from '../db/db'
import { getActiveProfile, updateProfile } from '../db/profileRepo'
import * as alerts from '../lib/walkAlerts'
import WalkScreen from './WalkScreen'

vi.mock('../lib/walkAlerts', () => ({ alertPaused: vi.fn(), alertResumed: vi.fn(), startSilentLoop: vi.fn(() => vi.fn()) }))

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { watchPosition: () => 1, clearWatch: vi.fn() } })
})

async function run(patch: Parameters<typeof updateProfile>[1]) {
  const db = new GymDb(`t-${newId()}`)
  await getActiveProfile(db)
  const profile = await updateProfile(db, patch)
  render(<WalkScreen db={db} profile={profile} onBack={() => {}} />)
  await userEvent.click(screen.getByRole('button', { name: 'Start' }))
  await screen.findByTestId('walk-black')
  const vis = vi.spyOn(document, 'visibilityState', 'get')
  vi.useFakeTimers({ toFake: ['Date'] })
  vis.mockReturnValue('hidden')
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  vi.advanceTimersByTime(120000)
  vis.mockReturnValue('visible')
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  vi.useRealTimers()
  vis.mockRestore()
}

test('alerts fire on hide and on resume with the gap', async () => {
  await run({})
  expect(alerts.alertPaused).toHaveBeenCalledTimes(1)
  expect(alerts.alertResumed).toHaveBeenCalledWith(120000, expect.anything(), undefined)
  expect(alerts.startSilentLoop).not.toHaveBeenCalled()
})

test('no alerts when turned off; the experiment starts the silent loop only when on', async () => {
  await run({ walkAlerts: false, walkKeepRunning: true })
  expect(alerts.alertPaused).not.toHaveBeenCalled()
  expect(alerts.alertResumed).not.toHaveBeenCalled()
  expect(alerts.startSilentLoop).toHaveBeenCalledTimes(1)
})
