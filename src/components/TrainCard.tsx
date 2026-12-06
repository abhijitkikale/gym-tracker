import { useEffect, useState } from 'react'
import type { GymDb } from '../db/db'
import { listRoutines } from '../db/routineRepo'
import { listSessions } from '../db/sessionRepo'
import type { Profile, Routine } from '../db/types'
import { toDateKey } from '../lib/dateKey'
import { activeProgram, currentRoutineId } from '../db/programRepo'
import { nextRoutine, trainedDates, weekRow, weeksInARow, type WeekDay } from '../lib/weekStats'

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

interface Props {
  db: GymDb
  profile: Profile
  onStart: (routineId: string) => void
  onOpenRoutines?: () => void
}

/** Week streak row and the "Next up" routine card for the Today screen. */
export default function TrainCard({ db, profile, onStart, onOpenRoutines }: Props) {
  const [week, setWeek] = useState<WeekDay[]>([])
  const [streak, setStreak] = useState(0)
  const [next, setNext] = useState<Routine | undefined>()
  const [all, setAll] = useState(false)
  const target = profile.weeklyTarget && profile.weeklyTarget > 0 ? profile.weeklyTarget : 1

  useEffect(() => {
    let cancelled = false
    const today = toDateKey(new Date())
    Promise.all([trainedDates(db, profile.id), listRoutines(db, profile.id), listSessions(db, profile.id), activeProgram(db, profile.id)])
      .then(([dates, routines, sessions, program]) => {
        if (cancelled) return
        setWeek(weekRow(dates, today))
        setStreak(weeksInARow(dates, today, target))
        setNext(routines.find((r) => r.id === currentRoutineId(program)) ?? nextRoutine(routines, sessions))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, profile.id, target])

  const items = next ? (all ? next.items : next.items.slice(0, 3)) : []
  return (
    <>
      <section className="card" aria-label="Week streak">
        <h2>
          {streak} week streak
        </h2>
        <ul className="week-row" aria-label="This week">
          {week.map((d, i) => (
            <li
              key={d.date}
              className={`week-day${d.trained ? ' on' : ''}${d.isToday ? ' today' : ''}`}
              aria-label={`${DAY_NAMES[i]}${d.trained ? ' trained' : ''}${d.isToday ? ' today' : ''}`}
            >
              {d.label}
            </li>
          ))}
        </ul>
      </section>
      <section className="card" aria-label="Next up">
        <h2>Next up</h2>
        {next ? (
          <>
            <p>
              <strong>{next.name}</strong>
            </p>
            <ul className="sheet-list">
              {items.map((it, i) => (
                <li key={`${it.libId ?? it.name}-${i}`}>
                  {it.name ?? 'Exercise'} <span className="muted">{it.sets} sets · {it.repsMin === it.repsMax ? it.repsMin : `${it.repsMin}-${it.repsMax}`} reps</span>
                </li>
              ))}
            </ul>
            {next.items.length > 3 && (
              <button type="button" className="link-btn" onClick={() => setAll((v) => !v)}>
                {all ? 'Show less' : `Show ${next.items.length - 3} more`}
              </button>
            )}
            <button type="button" className="primary" onClick={() => onStart(next.id)}>
              Start workout
            </button>
          </>
        ) : (
          <>
            <p className="empty">Add a routine to see what is next.</p>
            {onOpenRoutines && (
              <button type="button" onClick={onOpenRoutines}>
                Browse routines
              </button>
            )}
          </>
        )}
      </section>
    </>
  )
}
