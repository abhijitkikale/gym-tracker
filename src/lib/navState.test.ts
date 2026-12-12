import { clearNav, loadNav, saveNav } from './navState'

beforeEach(() => clearNav())

test('returns the saved screen later the same day', () => {
  saveNav({ tab: 'calendar', gymDate: '2026-12-06', routineId: 'r1', moreView: 'menu' }, 1_000_000)
  expect(loadNav(1_000_000 + 60_000)).toMatchObject({ tab: 'calendar', gymDate: '2026-12-06', routineId: 'r1' })
})

test('returns null the next day, when empty or when corrupt', () => {
  expect(loadNav()).toBeNull()
  saveNav({ tab: 'more', gymDate: null, moreView: 'settings' }, 1_000_000)
  expect(loadNav(1_000_000 + 36 * 3_600_000)).toBeNull()
  localStorage.setItem('gym.nav', '{bad')
  expect(loadNav()).toBeNull()
  localStorage.setItem('gym.nav', JSON.stringify({ tab: 'nope', savedAt: Date.now() }))
  expect(loadNav()).toBeNull()
})
