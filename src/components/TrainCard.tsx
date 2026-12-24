import { useEffect, useState } from 'react'
import type { GymDb } from '../db/db'
import { listRoutines } from '../db/routineRepo'
import { listSessions } from '../db/sessionRepo'
import type { Profile, Program, Routine } from '../db/types'
import { toDateKey } from '../lib/dateKey'
import { activeProgram, currentRoutineId, reconcileProgram } from '../db/programRepo'
import { ExerciseInfoFor } from './ExerciseInfo'
import { loadLibrary } from '../lib/library'
import type { LibraryExercise } from '../data/libraryTypes'
import ProgramSchedule from './ProgramSchedule'
import { dayTypeLabel } from '../lib/dayTypes'
import { nextRoutine, trainedDates, weekRow, weeksInARow, type WeekDay } from '../lib/weekStats'

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

interface Props {
  db: GymDb
  profile: Profile
  onStart: (routineId: string) => void
  onOpenRoutines?: () => void
  /** Opens the logger with no routine. */
  onFree?: () => void
  onOpenProgress?: () => void
  workedOut?: boolean
}

/** Week streak row and the "Next up" routine card for the Today screen. */
export default function TrainCard({ db, profile, onStart, onOpenRoutines, onFree, onOpenProgress, workedOut }: Props) {
  const [week, setWeek] = useState<WeekDay[]>([])
  const [streak, setStreak] = useState(0)
  const [next, setNext] = useState<Routine | undefined>()
  const [all, setAll] = useState(false)
  const [program, setProgram] = useState<Program | undefined>()
  const [allRoutines, setAllRoutines] = useState<Routine[]>([])
  const [tick, setTick] = useState(0)
  const [finishedToday, setFinishedToday] = useState(false)
  const [lib, setLib] = useState<LibraryExercise[]>([])
  useEffect(() => {
    let on = true
    loadLibrary().then((l) => on && setLib(l)).catch(() => {})
    return () => {
      on = false
    }
  }, [])
  const target = profile.weeklyTarget && profile.weeklyTarget > 0 ? profile.weeklyTarget : 1

  useEffect(() => {
    let cancelled = false
    const today = toDateKey(new Date())
    reconcileProgram(db, profile.id, today)
      .catch(() => {})
      .then(() => Promise.all([trainedDates(db, profile.id), listRoutines(db, profile.id), listSessions(db, profile.id), activeProgram(db, profile.id)]))
      .then(([dates, routines, sessions, program]) => {
        if (cancelled) return
        setFinishedToday(sessions.some((x) => x.date === today && !!x.endedAt))
        setWeek(weekRow(dates, today))
        setStreak(weeksInARow(dates, today))
        setProgram(program)
        setAllRoutines(routines)
        setNext(routines.find((r) => r.id === currentRoutineId(program)) ?? nextRoutine(routines, sessions))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, profile.id, target, tick])

  const items = next ? (all ? next.items : next.items.slice(0, 3)) : []
  return (
    <>
      <section className="card" aria-label="Week streak">
        <h2>
          {streak} week streak
        </h2>
        {target > 1 && (
          <p className="muted">
            {week.filter((d) => d.trained).length} of {target} days this week
          </p>
        )}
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
      <section className="card" aria-label="Today's workout">
        <h2>Today&apos;s workout</h2>
        {finishedToday && next ? (
          <>
            <p className="empty empty-ok">Today&apos;s workout is done. No exercises left today.</p>
            <p className="muted">
              Next up: {next.dayType ? dayTypeLabel(next.dayType) : next.name}
              {next.dayType ? ` (${next.name})` : ''}
            </p>
            {onFree && (
              <button type="button" className="primary" onClick={onFree}>
                Add an extra workout
              </button>
            )}
            <button type="button" className="link-btn" onClick={() => onStart(next.id)}>
              Start {next.dayType ? dayTypeLabel(next.dayType) : next.name} now anyway
            </button>
          </>
        ) : next ? (
          <>
            <p>
              <strong>{next.dayType ? dayTypeLabel(next.dayType) : next.name}</strong>
            </p>
            {next.dayType && <p className="muted">{next.name}</p>}
            <ul className="sheet-list">
              {items.map((it, i) => (
                <li key={`${it.libId ?? it.name}-${i}`} className="pick-row">
                  <span>
                    {it.name ?? 'Exercise'} <span className="muted">{it.sets} sets · {it.repsMin === it.repsMax ? it.repsMin : `${it.repsMin}-${it.repsMax}`} reps</span>
                  </span>
                  <ExerciseInfoFor libId={it.libId} name={it.name} lib={lib} db={db} />
                </li>
              ))}
            </ul>
            {next.items.length > 3 && (
              <button type="button" className="link-btn" onClick={() => setAll((v) => !v)}>
                {all ? 'Show less' : `Show ${next.items.length - 3} more`}
              </button>
            )}
            {workedOut && <p className="muted">Workout in progress. Tap Continue when you are ready, then Finish workout at the end.</p>}
            <button type="button" className="primary" onClick={() => onStart(next.id)}>
              {workedOut ? 'Continue workout' : 'Start workout'}
            </button>
          </>
        ) : (
          <>
            <p className="empty">No plan yet. Create one to see your workout here.</p>
            {onOpenRoutines && (
              <button type="button" onClick={onOpenRoutines}>
                Browse routines
              </button>
            )}
          </>
        )}
        {program && <ProgramSchedule db={db} program={program} routines={allRoutines} onChanged={() => setTick((t) => t + 1)} />}
        {workedOut !== undefined && !(finishedToday && next) && (
          <p className={workedOut ? 'empty empty-ok' : 'empty'}>{workedOut ? 'Workout logged today.' : 'No workout logged today.'}</p>
        )}
        {onFree && !(finishedToday && next) && (
          <button type="button" onClick={onFree}>
            Log a free workout
          </button>
        )}
        {onOpenProgress && (
          <button type="button" className="link-btn" onClick={onOpenProgress}>
            See progress
          </button>
        )}
      </section>
    </>
  )
}
