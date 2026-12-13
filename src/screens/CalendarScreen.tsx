import { photos } from '../assets/photos'
import { useEffect, useState } from 'react'
import type { GymDb } from '../db/db'
import { daysWithWorkouts } from '../db/workoutRepo'
import { activeProgram, dayDate, dayOn, isBeforeCurrent } from '../db/programRepo'
import { listRoutines } from '../db/routineRepo'
import type { Program, Routine } from '../db/types'
import { toDateKey } from '../lib/dateKey'
import { dayTypeLabel } from '../lib/dayTypes'
import { niceDate } from '../components/ProgramSchedule'
import { ExerciseInfoFor } from '../components/ExerciseInfo'
import { loadLibrary } from '../lib/library'
import type { LibraryExercise } from '../data/libraryTypes'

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
  const [program, setProgram] = useState<Program | undefined>()
  const [routines, setRoutines] = useState<Routine[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [lib, setLib] = useState<LibraryExercise[]>([])
  useEffect(() => {
    let on = true
    loadLibrary().then((l) => on && setLib(l)).catch(() => {})
    return () => {
      on = false
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all([activeProgram(db, profileId), listRoutines(db, profileId)])
      .then(([p, r]) => {
        if (cancelled) return
        setProgram(p)
        setRoutines(r)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, profileId])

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

  const plannedKeys = new Set(program ? program.days.map((d) => dayDate(program, d)) : [])
  const planned = picked ? dayOn(program, picked) : undefined
  const plannedRoutine = routines.find((r) => r.id === planned?.routineId)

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
              className={`cal-day${days.has(day) ? ' has-workout' : ''}${plannedKeys.has(key) ? ' has-plan' : ''}${picked === key ? ' picked' : ''}`}
              aria-current={key === todayKey ? 'date' : undefined}
              aria-pressed={picked === key}
              onClick={() => setPicked(key)}
            >
              {day}
              {days.has(day) && <span className="cal-dot" data-testid={`dot-${key}`} />}
            </button>
          )
        })}
      </div>
      <p className="cal-legend" aria-hidden="true">
        <span className="cal-dot-key" /> Workout day
        {program && (
          <>
            {' '}
            <span className="cal-plan-key" /> Planned
          </>
        )}
      </p>
      {picked && (
        <section className="card" aria-label="Plan for the day">
          <h2>{niceDate(picked, todayKey).replace(/^./, (c) => c.toUpperCase())}</h2>
          {planned && plannedRoutine ? (
            <>
              <p>
                <strong>{plannedRoutine.dayType ? dayTypeLabel(plannedRoutine.dayType) : plannedRoutine.name}</strong>{' '}
                <span className="muted">
                  {program && isBeforeCurrent(program, planned) ? 'done or passed' : 'planned'} · week {planned.week} of {program?.weeks}
                </span>
              </p>
              {plannedRoutine.dayType && <p className="muted">{plannedRoutine.name}</p>}
              <ul className="sheet-list">
                {plannedRoutine.items.map((it, i) => (
                  <li key={`${it.libId ?? it.name}-${i}`} className="pick-row">
                    <span>
                      {it.name ?? 'Exercise'}{' '}
                      <span className="muted">
                        {it.sets} sets · {it.repsMin === it.repsMax ? it.repsMin : `${it.repsMin}-${it.repsMax}`} reps
                      </span>
                    </span>
                    <ExerciseInfoFor libId={it.libId} name={it.name} lib={lib} db={db} />
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="muted">{program ? 'Rest day. Nothing planned.' : 'No plan for this day.'}</p>
          )}
          <button type="button" onClick={() => onOpenDate(picked)}>
            Log workout for this day
          </button>
        </section>
      )}
    </section>
  )
}
