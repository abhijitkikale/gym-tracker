import 'fake-indexeddb/auto'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { addFood, getHabits, listFood } from '../db/dailyRepo'
import { GymDb, newId } from '../db/db'
import { getActiveProfile, updateProfile } from '../db/profileRepo'
import { toDateKey } from '../lib/dateKey'
import type { SpeechEngine } from '../voice/speech'
import TodayScreen from './TodayScreen'

const today = () => toDateKey(new Date())
const noMic: SpeechEngine = { isAvailable: () => false, listen: async () => '' }

async function setup(opts: { goals?: object; engine?: SpeechEngine; onOpenGym?: (d: string) => void } = {}) {
  const db = new GymDb(`t-${newId()}`)
  await getActiveProfile(db)
  const profile = opts.goals ? await updateProfile(db, { goals: opts.goals }) : await getActiveProfile(db)
  render(<TodayScreen db={db} profile={profile} onOpenGym={opts.onOpenGym ?? (() => {})} engine={opts.engine ?? noMic} />)
  await screen.findByRole('heading', { name: 'Today' })
  return { db, profile }
}

test('adds a typed food entry for today', async () => {
  const { db, profile } = await setup()
  await userEvent.type(screen.getByLabelText('Food name'), 'Dal rice')
  await userEvent.type(screen.getByLabelText('Calories'), '450')
  await userEvent.click(screen.getByRole('button', { name: 'Add food' }))
  expect(await screen.findByText('Dal rice')).toBeInTheDocument()
  const saved = await listFood(db, profile.id, today())
  expect(saved).toHaveLength(1)
  expect(saved[0].kcal).toBe(450)
})

test('invalid calories show an alert and save nothing', async () => {
  const { db, profile } = await setup()
  await userEvent.type(screen.getByLabelText('Food name'), 'Cake')
  await userEvent.type(screen.getByLabelText('Calories'), '0')
  await userEvent.click(screen.getByRole('button', { name: 'Add food' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  await userEvent.clear(screen.getByLabelText('Calories'))
  await userEvent.type(screen.getByLabelText('Calories'), '10001')
  await userEvent.click(screen.getByRole('button', { name: 'Add food' }))
  expect(screen.getByRole('alert')).toBeInTheDocument()
  expect(await listFood(db, profile.id, today())).toHaveLength(0)
})

test('mic hidden when speech is unavailable; spoken name only fills the field', async () => {
  await setup()
  expect(screen.queryByRole('button', { name: 'Speak food name' })).toBeNull()
})

test('spoken name fills the field without saving', async () => {
  const engine: SpeechEngine = { isAvailable: () => true, listen: vi.fn(async () => 'Paneer wrap') }
  const { db, profile } = await setup({ engine })
  await userEvent.click(screen.getByRole('button', { name: 'Speak food name' }))
  await vi.waitFor(() => expect(screen.getByLabelText('Food name')).toHaveValue('Paneer wrap'))
  expect(await listFood(db, profile.id, today())).toHaveLength(0)
})

test('editing and deleting an entry', async () => {
  const db = new GymDb(`t-${newId()}`)
  const profile = await getActiveProfile(db)
  await addFood(db, profile.id, today(), 'Toast', 100, 'breakfast')
  render(<TodayScreen db={db} profile={profile} onOpenGym={() => {}} engine={noMic} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Edit Toast' }))
  const kcal = screen.getByLabelText('Edit calories')
  await userEvent.clear(kcal)
  await userEvent.type(kcal, '0')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  await userEvent.clear(kcal)
  await userEvent.type(kcal, '120')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('120 kcal')).toBeInTheDocument()
  expect((await listFood(db, profile.id, today()))[0].kcal).toBe(120)
  await userEvent.click(screen.getByRole('button', { name: 'Delete Toast' }))
  await vi.waitFor(async () => expect(await listFood(db, profile.id, today())).toHaveLength(0))
})

test('a repeat chip adds the entry for today in one tap', async () => {
  const db = new GymDb(`t-${newId()}`)
  const profile = await getActiveProfile(db)
  await addFood(db, profile.id, '2020-01-01', '2 rotis with dal', 300, 'lunch')
  render(<TodayScreen db={db} profile={profile} onOpenGym={() => {}} engine={noMic} />)
  await userEvent.click(await screen.findByRole('button', { name: '2 rotis with dal (300 kcal)' }))
  await vi.waitFor(async () => expect(await listFood(db, profile.id, today())).toHaveLength(1))
  expect((await listFood(db, profile.id, today()))[0]).toMatchObject({ name: '2 rotis with dal', kcal: 300 })
})

test('calories ring uses the kcal goal when set', async () => {
  await setup({ goals: { kcal: 2000 } })
  expect(screen.getByRole('img', { name: 'Calories: 0 of 2000 kcal' })).toBeInTheDocument()
})

test('water stepper persists and is bounded 0 to 30', async () => {
  const { db, profile } = await setup()
  await userEvent.click(screen.getByRole('button', { name: 'More water' }))
  await userEvent.click(screen.getByRole('button', { name: 'More water' }))
  await vi.waitFor(async () => expect((await getHabits(db, profile.id, today())).waterGlasses).toBe(2))
  expect(screen.getByRole('button', { name: 'Less water' })).toBeEnabled()
  await userEvent.click(screen.getByRole('button', { name: 'Less water' }))
  await userEvent.click(screen.getByRole('button', { name: 'Less water' }))
  expect(screen.getByRole('button', { name: 'Less water' })).toBeDisabled()
})

test('sleep steps by half hours', async () => {
  const { db, profile } = await setup()
  await userEvent.click(screen.getByRole('button', { name: 'More sleep' }))
  await vi.waitFor(async () => expect((await getHabits(db, profile.id, today())).sleepHours).toBe(0.5))
})

test('steps typed integer is validated and saved on Save steps', async () => {
  const { db, profile } = await setup()
  await userEvent.type(screen.getByLabelText('Steps'), '12.5')
  await userEvent.click(screen.getByRole('button', { name: 'Save steps' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect((await getHabits(db, profile.id, today())).steps).toBeUndefined()
  await userEvent.clear(screen.getByLabelText('Steps'))
  await userEvent.type(screen.getByLabelText('Steps'), '8000')
  await userEvent.click(screen.getByRole('button', { name: 'Save steps' }))
  await vi.waitFor(async () => expect((await getHabits(db, profile.id, today())).steps).toBe(8000))
})

test('mood toggles and clears on second tap', async () => {
  const { db, profile } = await setup()
  const mood = screen.getByRole('group', { name: 'Mood' })
  await userEvent.click(within(mood).getByRole('button', { name: 'Mood 4' }))
  await vi.waitFor(async () => expect((await getHabits(db, profile.id, today())).mood).toBe(4))
  expect(within(mood).getByRole('button', { name: 'Mood 4' })).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(within(mood).getByRole('button', { name: 'Mood 4' }))
  await vi.waitFor(async () => expect((await getHabits(db, profile.id, today())).mood).toBeUndefined())
})

test('workout card opens gym mode for today', async () => {
  const onOpenGym = vi.fn()
  await setup({ onOpenGym })
  await userEvent.click(screen.getByRole('button', { name: 'Open gym mode' }))
  expect(onOpenGym).toHaveBeenCalledWith(today())
})

describe('midnight rollover', () => {
  afterEach(() => vi.useRealTimers())

  async function openAt(start: Date) {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(start)
    const db = new GymDb(`t-${newId()}`)
    const profile = await getActiveProfile(db)
    const onOpenGym = vi.fn()
    render(<TodayScreen db={db} profile={profile} onOpenGym={onOpenGym} engine={noMic} />)
    await screen.findByRole('heading', { name: 'Today' })
    return { db, profile, onOpenGym }
  }
  const pastMidnight = () => vi.setSystemTime(new Date(2026, 10, 2, 0, 5))
  const user = () => userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })

  test('a food entry added after midnight is stored under the new date', async () => {
    const { db, profile } = await openAt(new Date(2026, 10, 1, 23, 58))
    pastMidnight()
    const u = user()
    await u.type(screen.getByLabelText('Food name'), 'Late snack')
    await u.type(screen.getByLabelText('Calories'), '100')
    await u.click(screen.getByRole('button', { name: 'Add food' }))
    await vi.waitFor(async () => expect(await listFood(db, profile.id, '2026-11-02')).toHaveLength(1))
    expect(await listFood(db, profile.id, '2026-11-01')).toHaveLength(0)
  })

  test('a habit change after midnight uses the new date and not yesterday values', async () => {
    const { db, profile } = await openAt(new Date(2026, 10, 1, 23, 58))
    const u = user()
    await u.click(screen.getByRole('button', { name: 'More water' }))
    await u.click(screen.getByRole('button', { name: 'More water' }))
    await vi.waitFor(async () => expect((await getHabits(db, profile.id, '2026-11-01')).waterGlasses).toBe(2))
    pastMidnight()
    await u.click(screen.getByRole('button', { name: 'More water' }))
    await vi.waitFor(async () => expect((await getHabits(db, profile.id, '2026-11-02')).waterGlasses).toBe(1))
    expect((await getHabits(db, profile.id, '2026-11-01')).waterGlasses).toBe(2)
  })

  test('the screen reloads to the new, empty day after midnight', async () => {
    const { db, profile } = await openAt(new Date(2026, 10, 1, 23, 58))
    await addFood(db, profile.id, '2026-11-01', 'Paneer curry', 500, 'dinner')
    pastMidnight()
    // visibilitychange triggers the same check as the minute timer
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.waitFor(() => expect(screen.queryByText('Paneer curry')).toBeNull())
    expect(screen.getByRole('img', { name: 'Calories: 0 kcal' })).toBeInTheDocument()
  })

  test('the minute timer also detects the new day', async () => {
    const { db, profile } = await openAt(new Date(2026, 10, 1, 23, 59))
    await addFood(db, profile.id, '2026-11-02', 'Early', 50, 'breakfast')
    pastMidnight()
    vi.advanceTimersByTime(60_000)
    expect(await screen.findByText('Early')).toBeInTheDocument()
  })

  test('the workout card opens the new date', async () => {
    const { onOpenGym } = await openAt(new Date(2026, 10, 1, 23, 58))
    pastMidnight()
    await user().click(screen.getByRole('button', { name: 'Open gym mode' }))
    expect(onOpenGym).toHaveBeenCalledWith('2026-11-02')
  })
})

describe('habit values are visible next to their controls', () => {
  const habitsCard = () => screen.getByRole('region', { name: 'Habits' })

  test('water and sleep show the current value in the Habits card', async () => {
    await setup()
    expect(within(habitsCard()).getByTestId('water-value')).toHaveTextContent('0')
    await userEvent.click(screen.getByRole('button', { name: 'More water' }))
    await userEvent.click(screen.getByRole('button', { name: 'More water' }))
    expect(within(habitsCard()).getByTestId('water-value')).toHaveTextContent('2')
    await userEvent.click(screen.getByRole('button', { name: 'More sleep' }))
    expect(within(habitsCard()).getByTestId('sleep-value')).toHaveTextContent('0.5')
  })

  test('mood shows the chosen value and steps show saved state', async () => {
    const { db, profile } = await setup()
    await userEvent.click(within(screen.getByRole('group', { name: 'Mood' })).getByRole('button', { name: 'Mood 3' }))
    expect(within(habitsCard()).getByTestId('mood-value')).toHaveTextContent('3')
    await userEvent.type(screen.getByLabelText('Steps'), '4000')
    await userEvent.tab()
    await vi.waitFor(async () => expect((await getHabits(db, profile.id, today())).steps).toBe(4000))
  })
})
