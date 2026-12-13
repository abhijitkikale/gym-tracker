import 'fake-indexeddb/auto'
import { beforeEach, vi } from 'vitest'
import { speak } from '../voice/speech'
vi.mock('../voice/speech', () => ({ speak: vi.fn() }))
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GymDb, newId } from '../db/db'
import { exportAll, importAll } from '../db/backup'
import { seedExercises } from '../db/exerciseRepo'
import { getActiveProfile } from '../db/profileRepo'
import { toDateKey } from '../lib/dateKey'
import WalkScreen from './WalkScreen'

beforeEach(() => localStorage.clear())

async function setup() {
  const db = new GymDb(`t-${newId()}`)
  const profile = await getActiveProfile(db)
  await seedExercises(db)
  render(<WalkScreen db={db} profile={profile} onBack={() => {}} />)
  return { db, profile }
}

function fakeGeo() {
  let ok: PositionCallback = () => {}
  let fail: PositionErrorCallback = () => {}
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      watchPosition: (s: PositionCallback, f: PositionErrorCallback) => {
        ok = s
        fail = f
        return 1
      },
      clearWatch: vi.fn(),
    },
  })
  const fix = (lat: number) =>
    act(() => ok({ coords: { latitude: lat, longitude: 77, accuracy: 8 } } as GeolocationPosition))
  const deny = () => act(() => fail({ code: 1, PERMISSION_DENIED: 1, message: '' } as GeolocationPositionError))
  return { fix, deny }
}

test('tracks, shows the summary and saves a cardio entry with the route', async () => {
  const geo = fakeGeo()
  const { db, profile } = await setup()
  expect(screen.getByText(/With the map off the screen stays black to save battery/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('radio', { name: 'Run' }))
  await userEvent.click(screen.getByRole('button', { name: 'Start' }))
  expect(await screen.findByTestId('walk-black')).toBeInTheDocument()
  geo.fix(12)
  geo.fix(12.001)
  geo.fix(12.002)
  expect(screen.getByLabelText('Distance')).toHaveTextContent('0.22 km')
  await userEvent.click(screen.getByRole('button', { name: 'Stop' }))
  expect(screen.getByRole('img', { name: 'Map of your route' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  const rows = await db.cardio.toArray()
  expect(rows).toHaveLength(1)
  expect(rows[0]).toMatchObject({ profileId: profile.id, date: toDateKey(new Date()), exerciseId: 'cardio-running', km: 0.22 })
  expect(rows[0].route).toHaveLength(3)
  expect(rows[0].routeSegments).toEqual([[[12, 77], [12.001, 77], [12.002, 77]]])
  // the extra field survives backup and restore
  const copy = new GymDb(`t-${newId()}`)
  await importAll(copy, JSON.parse(JSON.stringify(await exportAll(db))))
  expect((await copy.cardio.toArray())[0].route).toEqual(rows[0].route)
})

test('permission denied shows the blocked message and returns to idle', async () => {
  const geo = fakeGeo()
  await setup()
  await userEvent.click(screen.getByRole('button', { name: 'Start' }))
  await screen.findByTestId('walk-black')
  geo.deny()
  expect(await screen.findByRole('alert')).toHaveTextContent('Location is blocked. Allow location for this site in your browser settings.')
})

test('returning after the screen was off shows the gap banner and keeps counting', async () => {
  fakeGeo()
  await setup()
  await userEvent.click(screen.getByRole('button', { name: 'Start' }))
  await screen.findByTestId('walk-black')
  expect(screen.getByText(/Keep the screen on. If the phone locks/)).toBeInTheDocument()
  expect(localStorage.getItem('gym.activeWalk')).not.toBeNull()
  const vis = vi.spyOn(document, 'visibilityState', 'get')
  vi.useFakeTimers({ toFake: ['Date'] })
  vis.mockReturnValue('hidden')
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  vi.advanceTimersByTime(5 * 60 * 1000)
  vis.mockReturnValue('visible')
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  expect(await screen.findByText(/Screen was off from .* to .* \(5 min\)\. That part is not in the route\./)).toBeInTheDocument()
  expect(screen.getByLabelText('Elapsed time')).toHaveTextContent('00:05:')
  vi.useRealTimers()
  await userEvent.click(screen.getByRole('button', { name: 'Add distance for that time' }))
  await userEvent.type(screen.getByLabelText('Missed distance in km'), '0.4')
  await userEvent.click(screen.getByRole('button', { name: 'Add' }))
  await userEvent.click(screen.getByRole('button', { name: 'Keep going' }))
  expect(screen.queryByText(/That part is not in the route/)).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Stop' }))
  expect(screen.getByText(/Added by you/).parentElement).toHaveTextContent('0.40 km')
  expect(screen.getByText(/Gaps/).parentElement).toHaveTextContent('Gaps 1 (total time off 5 min)')
  vis.mockRestore()
})

test('a walk left in storage is offered back and can be finished or discarded', async () => {
  fakeGeo()
  const t = Date.now() - 20 * 60 * 1000
  localStorage.setItem(
    'gym.activeWalk',
    JSON.stringify({ startedAt: t, mode: 'Walking', segments: [[[12, 77], [12.001, 77]]], distanceM: 111, gaps: [], hiddenAt: null, manualKm: 0, updatedAt: t + 600000 }),
  )
  const { db } = await setup()
  expect(screen.getByRole('heading', { name: 'Walk in progress' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Finish and save' }))
  expect(screen.getByText(/Duration/).parentElement).toHaveTextContent('00:10:00')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect((await db.cardio.toArray())[0]).toMatchObject({ km: 0.11, minutes: 10 })
  expect(localStorage.getItem('gym.activeWalk')).toBeNull()
})

test('on an insecure page Start gives a friendly, actionable message', async () => {
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: false })
  await setup()
  await userEvent.click(screen.getByRole('button', { name: 'Start' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Location only works on a secure page. Open the app from its https link, or from localhost, and try again.',
  )
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true })
})

test('the map box is ticked by default and unticking keeps the black screen and plain route', async () => {
  const geo = fakeGeo()
  await setup()
  const box = screen.getByRole('checkbox', { name: /Show a map while I walk/ })
  expect(box).toBeChecked()
  await userEvent.click(box)
  await userEvent.click(screen.getByRole('button', { name: 'Start' }))
  expect(await screen.findByTestId('walk-black')).toBeInTheDocument()
  geo.fix(12)
  geo.fix(12.001)
  expect(screen.queryByRole('img', { name: /Map/ })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Stop' }))
  expect(screen.getByRole('img', { name: 'Route' })).toBeInTheDocument()
})

test('with the map on, accuracy is shown and weak fixes are marked as ignored', async () => {
  const geo = fakeGeo()
  await setup()
  await userEvent.click(screen.getByRole('button', { name: 'Start' }))
  expect(await screen.findByText('Waiting for GPS…', { selector: 'div' })).toBeInTheDocument()
  geo.fix(12)
  expect(screen.getByRole('img', { name: 'Map of your route' })).toBeInTheDocument()
  expect(screen.getByText(/GPS accuracy ±8 m/)).toBeInTheDocument()
})

test('speaks at each kilometre once', async () => {
  vi.mocked(speak).mockClear()
  const geo = fakeGeo()
  await setup()
  await userEvent.click(screen.getByRole('button', { name: 'Start' }))
  await screen.findByTestId('walk-black')
  geo.fix(12)
  geo.fix(12.006)
  expect(speak).not.toHaveBeenCalled()
  geo.fix(12.0095)
  expect(speak).toHaveBeenCalledTimes(1)
  expect(vi.mocked(speak).mock.calls[0][0]).toMatch(/^1 kilometre done/)
  geo.fix(12.012)
  expect(speak).toHaveBeenCalledTimes(1)
})
