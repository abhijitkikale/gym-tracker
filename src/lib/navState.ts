/** Remembers the open screen so the app reopens where the user left it (within 30 minutes). */
export const NAV_KEY = 'gym.nav'
export const NAV_MAX_AGE_MS = 30 * 60 * 1000

export interface NavState {
  tab: 'today' | 'calendar' | 'health' | 'more'
  gymDate: string | null
  routineId?: string
  moreView: string
  savedAt: number
}

const TABS = ['today', 'calendar', 'health', 'more']

export function saveNav(s: Omit<NavState, 'savedAt'>, now = Date.now()): void {
  try {
    localStorage.setItem(NAV_KEY, JSON.stringify({ ...s, savedAt: now }))
  } catch {
    /* storage may be unavailable; the app just opens on Today */
  }
}

/** Returns the saved screen, or null when nothing is saved, it is corrupt, or it is older than 30 minutes. */
export function loadNav(now = Date.now()): NavState | null {
  try {
    const raw = localStorage.getItem(NAV_KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as NavState
    if (!s || typeof s.savedAt !== 'number' || !TABS.includes(s.tab)) return null
    if (now - s.savedAt > NAV_MAX_AGE_MS || now < s.savedAt - 60_000) return null
    return { ...s, gymDate: typeof s.gymDate === 'string' ? s.gymDate : null, moreView: typeof s.moreView === 'string' ? s.moreView : 'menu' }
  } catch {
    return null
  }
}

export function clearNav(): void {
  try {
    localStorage.removeItem(NAV_KEY)
  } catch {
    /* ignore */
  }
}
