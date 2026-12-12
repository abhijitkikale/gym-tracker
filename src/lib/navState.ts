/** Remembers the open screen so the app reopens where the user left it, for the rest of that day. */
export const NAV_KEY = 'gym.nav'
const dayOf = (t: number): string => {
  const d = new Date(t)
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}
/** True when both moments fall on the same local calendar day. */
export const sameDay = (a: number, b: number): boolean => dayOf(a) === dayOf(b)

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

/** Returns the saved screen, or null when nothing is saved, it is corrupt, or it was saved on an earlier day. */
export function loadNav(now = Date.now()): NavState | null {
  try {
    const raw = localStorage.getItem(NAV_KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as NavState
    if (!s || typeof s.savedAt !== 'number' || !TABS.includes(s.tab)) return null
    if (!sameDay(now, s.savedAt)) return null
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
