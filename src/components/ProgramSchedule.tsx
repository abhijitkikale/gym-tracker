import { useState } from 'react'
import type { GymDb } from '../db/db'
import {
  currentDay,
  dayDate,
  isBeforeCurrent,
  missedDay,
  restartProgramOn,
  shiftProgram,
  skipCurrentDay,
  swapWithDay,
} from '../db/programRepo'
import type { Program, Routine } from '../db/types'
import { toDateKey } from '../lib/dateKey'
import { addDays, daysBetween, parseKey } from '../lib/schedule'

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "Today", "Tomorrow" or "Mon 12 Oct". */
export function niceDate(key: string, today = toDateKey(new Date())): string {
  if (key === today) return 'today'
  if (key === addDays(today, 1)) return 'tomorrow'
  const d = parseKey(key)
  return `${WD[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`
}

interface Props {
  db: GymDb
  program: Program
  routines: Routine[]
  /** Called after any change so the parent can reload. */
  onChanged: () => void
  /** Injectable for tests. */
  today?: string
}

/** Next planned day, what to do about a missed day, and taking a break (shift by days or restart on a date). */
export default function ProgramSchedule({ db, program, routines, onChanged, today = toDateKey(new Date()) }: Props) {
  const [gap, setGap] = useState('2')
  const [restart, setRestart] = useState(addDays(today, 1))
  const [other, setOther] = useState('')
  const [error, setError] = useState('')
  const cur = currentDay(program)
  if (!cur) return null
  const nameOf = (id: string) => routines.find((r) => r.id === id)?.name ?? 'Workout'
  const date = dayDate(program, cur)
  const missed = missedDay(program, today)
  const late = daysBetween(date, today)
  const others = program.days.filter((d) => !isBeforeCurrent(program, d) && d !== cur).slice(0, program.days.length)
  const uniqueOthers = others.filter((d, i) => others.findIndex((x) => x.routineId === d.routineId) === i && d.routineId !== cur.routineId)

  const run = async (fn: () => Promise<void>) => {
    setError('')
    try {
      await fn()
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change the plan.')
    }
  }

  const gapDays = Math.round(Number(gap))
  const gapOk = Number.isFinite(gapDays) && gapDays >= 1 && gapDays <= 90

  return (
    <div className="program-schedule" aria-label="Plan schedule">
      <p>
        <strong>Next in your plan:</strong> {nameOf(cur.routineId)} <span className="muted">({niceDate(date, today)})</span>
      </p>
      {program.trainer && <p className="muted">Trainer: {program.trainer}</p>}
      {missed && (
        <div role="group" aria-label="Missed workout" className="missed-box">
          <p>
            <strong>You missed {nameOf(cur.routineId)}</strong> <span className="muted">({niceDate(date, today)})</span>. What do you want to do?
          </p>
          <button type="button" className="primary" onClick={() => run(() => shiftProgram(db, program.id, 1))}>
            Shift the whole plan by one day
          </button>
          {late > 1 && (
            <button type="button" onClick={() => run(() => restartProgramOn(db, program.id, today))}>
              Move the plan to start today
            </button>
          )}
          {uniqueOthers.length > 0 && (
            <div>
              <label>
                Do another day today
                <select value={other} onChange={(e) => setOther(e.target.value)}>
                  <option value="">Choose a day</option>
                  {uniqueOthers.map((d) => (
                    <option key={`${d.week}-${d.dayNo}`} value={`${d.week}-${d.dayNo}`}>
                      {nameOf(d.routineId)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                disabled={!other}
                onClick={() => {
                  const [week, dayNo] = other.split('-').map(Number)
                  void run(() => swapWithDay(db, program.id, { week, dayNo }, today))
                }}
              >
                Swap it in for today
              </button>
            </div>
          )}
          <button type="button" onClick={() => run(() => skipCurrentDay(db, program.id))}>
            Skip it and carry on
          </button>
        </div>
      )}
      <details className="break-box">
        <summary>Take a break</summary>
        <p className="muted">Can&apos;t train for a few days? Move the rest of your plan later.</p>
        <label>
          Days to shift
          <input type="number" inputMode="numeric" min={1} max={90} value={gap} onChange={(e) => setGap(e.target.value)} />
        </label>
        <button type="button" disabled={!gapOk} onClick={() => run(() => shiftProgram(db, program.id, gapDays))}>
          Shift the plan by {gapOk ? gapDays : '…'} {gapDays === 1 ? 'day' : 'days'}
        </button>
        <label>
          Or restart on
          <input type="date" value={restart} min={today} onChange={(e) => setRestart(e.target.value)} />
        </label>
        <button type="button" disabled={!restart} onClick={() => run(() => restartProgramOn(db, program.id, restart))}>
          Restart the plan on this date
        </button>
      </details>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  )
}
