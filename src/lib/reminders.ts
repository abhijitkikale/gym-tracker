import type { Profile } from '../db/types'

export interface Reminders {
  /** Remind on training days when nothing is logged yet. */
  workout: boolean
  /** Weekdays to train on, 0 = Monday ... 6 = Sunday. */
  days: number[]
  /** Remind when no weight was logged for a week. */
  weight: boolean
}

export const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function readReminders(profile: Pick<Profile, 'reminders'>): Reminders {
  const r = (profile.reminders ?? {}) as Partial<Reminders>
  return {
    workout: r.workout === true,
    days: Array.isArray(r.days) ? r.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : [],
    weight: r.weight === true,
  }
}

/** Monday = 0 for a Date. */
export const weekdayIndex = (d: Date): number => (d.getDay() + 6) % 7

export interface DueInput {
  now: Date
  trainedToday: boolean
  /** Date key of the latest weight reading, if any. */
  lastWeightDate?: string
}

/** Messages to show on Today. In-app only: a web app cannot promise background notifications. */
export function dueReminders(r: Reminders, i: DueInput): string[] {
  const out: string[] = []
  if (r.workout && !i.trainedToday && r.days.includes(weekdayIndex(i.now))) out.push('Today is a training day. Start your workout.')
  if (r.weight) {
    const cutoff = new Date(i.now.getTime() - 7 * 86_400_000)
    const key = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(cutoff.getDate()).padStart(2, '0')}`
    if (!i.lastWeightDate || i.lastWeightDate < key) out.push('Log your weight. It has been a week.')
  }
  return out
}
