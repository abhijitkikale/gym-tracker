import 'fake-indexeddb/auto'
import { vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GymDb, newId } from '../db/db'
import { exportAll, importAll } from '../db/backup'
import { seedExercises } from '../db/exerciseRepo'
import { getActiveProfile } from '../db/profileRepo'
import { toDateKey } from '../lib/dateKey'
import WalkScreen from './WalkScreen'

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
  expect(screen.getByText(/The screen stays black to save battery/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('radio', { name: 'Run' }))
  await userEvent.click(screen.getByRole('button', { name: 'Start' }))
  expect(await screen.findByTestId('walk-black')).toBeInTheDocument()
  geo.fix(12)
  geo.fix(12.001)
  geo.fix(12.002)
  expect(screen.getByLabelText('Distance')).toHaveTextContent('0.22 km')
  await userEvent.click(screen.getByRole('button', { name: 'Stop' }))
  expect(screen.getByRole('img', { name: 'Route' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  const rows = await db.cardio.toArray()
  expect(rows).toHaveLength(1)
  expect(rows[0]).toMatchObject({ profileId: profile.id, date: toDateKey(new Date()), exerciseId: 'cardio-running', km: 0.22 })
  expect(rows[0].route).toHaveLength(3)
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

test('returning after the screen was off shows the note', async () => {
  fakeGeo()
  await setup()
  await userEvent.click(screen.getByRole('button', { name: 'Start' }))
  await screen.findByTestId('walk-black')
  const vis = vi.spyOn(document, 'visibilityState', 'get')
  vis.mockReturnValue('hidden')
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  vis.mockReturnValue('visible')
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  expect(await screen.findByText('Tracking was paused while the screen was off')).toBeInTheDocument()
  vis.mockRestore()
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
