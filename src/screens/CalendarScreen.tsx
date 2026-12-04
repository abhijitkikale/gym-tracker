import { photos } from '../assets/photos'
import { useEffect, useState } from 'react'
import type { GymDb } from '../db/db'
import { daysWithWorkouts } from '../db/workoutRepo'
import { toDateKey } from '../lib/dateKey'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

interface Props {
  db: GymDb
  profileId: string
  onOpenDate: (date: string) => void
  /** Injectable for tests; defaults to now. */
  today?: Date
}

export default function CalendarScreen({ db, profileId, onOpenDate, today }: Props) {
  const now = today ?? new Date()
  const todayKey = toDateKey(now)
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() })
  const [days, setDays] = useState<Set<number>>(new Set())

  useEffect(() => {
    let cancelled = false
    daysWithWorkouts(db, profileId, cursor.year, cursor.month + 1).then((d) => {
      if (!cancelled) setDays(d)
    })
    return () => {
      cancelled = true
    }
  }, [db, profileId, cursor])

  const shift = (delta: number) => {
    setDays(new Set())
    setCursor((c) => {
      const d = new Date(c.year, c.month + delta, 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })
  }

  const lead = (new Date(cursor.year, cursor.month, 1).getDay() + 6) % 7
  const count = new Date(cursor.year, cursor.month + 1, 0).getDate()
  const cells: (number | null)[] = [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: count }, (_, i) => i + 1),
  ]

  return (
    <section className="calendar">
      <header className="cal-head cal-photo" style={{ backgroundImage: `url(${photos.bannerCable})` }}>
        <button type="button" aria-label="Previous month" onClick={() => shift(-1)}>‹</button>
        <h1>{`${MONTHS[cursor.month]} ${cursor.year}`}</h1>
        <button type="button" aria-label="Next month" onClick={() => shift(1)}>›</button>
      </header>
      <div className="cal-grid">
        {WEEKDAYS.map((w) => (
          <div key={w} className="cal-wd">{w}</div>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <div key={`b${i}`} />
          const key = toDateKey(new Date(cursor.year, cursor.month, day))
          return (
            <button
              key={key}
              type="button"
              data-testid={`day-${key}`}
              className={days.has(day) ? 'cal-day has-workout' : 'cal-day'}
              aria-current={key === todayKey ? 'date' : undefined}
              onClick={() => onOpenDate(key)}
            >
              {day}
              {days.has(day) && <span className="cal-dot" data-testid={`dot-${key}`} />}
            </button>
          )
        })}
      </div>
      <p className="cal-legend" aria-hidden="true">
        <span className="cal-dot-key" /> Workout day
      </p>
    </section>
  )
}
