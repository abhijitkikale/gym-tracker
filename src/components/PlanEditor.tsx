import { useState } from 'react'
import type { GymDb } from '../db/db'
import { currentDay, editProgram, programWeekdays } from '../db/programRepo'
import { blankRoutine, saveRoutine } from '../db/routineRepo'
import type { Program, Routine } from '../db/types'
import WeekdayPicker from './WeekdayPicker'

interface Props {
  db: GymDb
  program: Program
  routines: Routine[]
  onClose: () => void
  /** Saves happened: reload. */
  onSaved: () => void | Promise<void>
  /** Open the exercise editor for one day. */
  onEditExercises: (r: Routine) => void
}

interface Row {
  routineId: string
  name: string
}

/** Change the whole running plan: name, weekdays, the order of the days, which workout each day is, and day names. */
export default function PlanEditor({ db, program, routines, onClose, onSaved, onEditExercises }: Props) {
  const nameOf = (id: string) => routines.find((r) => r.id === id)?.name ?? 'Workout'
  const [name, setName] = useState(program.name)
  const [weeks, setWeeks] = useState(program.weeks)
  const [weekdays, setWeekdays] = useState(() => programWeekdays(program))
  const [rows, setRows] = useState<Row[]>(() => {
    const week = currentDay(program)?.week ?? 1
    return program.days
      .filter((d) => d.week === week)
      .sort((a, b) => a.dayNo - b.dayNo)
      .map((d) => ({ routineId: d.routineId, name: nameOf(d.routineId) }))
  })
  const [error, setError] = useState('')

  const patch = (i: number, p: Partial<Row>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...p } : x)))
  const move = (i: number, d: -1 | 1) =>
    setRows((r) => {
      const next = [...r]
      ;[next[i], next[i + d]] = [next[i + d], next[i]]
      return next
    })

  /** Saves renamed days and the plan. Returns false when something is missing. */
  const save = async (): Promise<boolean> => {
    setError('')
    try {
      await editProgram(db, program.id, { name, weeks, weekdays, routineIds: rows.map((r) => r.routineId) })
      for (const row of rows) {
        const r = routines.find((x) => x.id === row.routineId)
        if (r && row.name.trim() && row.name.trim() !== r.name) await saveRoutine(db, { ...r, name: row.name })
      }
      await onSaved()
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the plan.')
      return false
    }
  }

  const addDay = async () => {
    const r = await saveRoutine(db, blankRoutine(program.profileId, `Day ${rows.length + 1}`))
    await onSaved()
    setRows((x) => [...x, { routineId: r.id, name: r.name }])
  }

  return (
    <section className="gym" aria-label="Edit plan">
      <button type="button" onClick={onClose}>
        Back
      </button>
      <h1>Edit plan</h1>
      <p className="muted">Changes apply from your next workout. Workouts already done stay as they were.</p>
      <label className="wide">
        Plan name
        <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="wide">
        Plan length (weeks)
        <input type="number" inputMode="numeric" min={1} max={52} value={weeks} onChange={(e) => setWeeks(Math.min(52, Math.max(1, Math.round(Number(e.target.value)) || 1)))} />
      </label>
      <WeekdayPicker value={weekdays} onChange={setWeekdays} />
      {rows.length !== weekdays.length && (
        <p className="muted hint">
          You have {rows.length} workouts and {weekdays.length} training days, so the workouts simply take turns.
        </p>
      )}
      <h2>Days in order</h2>
      <ul className="sheet-list">
        {rows.map((row, i) => (
          <li key={i} className="plan-day">
            <label className="wide">
              {`Day ${i + 1} workout`}
              <select value={row.routineId} onChange={(e) => patch(i, { routineId: e.target.value, name: nameOf(e.target.value) })}>
                {routines.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="wide">
              {`Day ${i + 1} name`}
              <input value={row.name} maxLength={60} onChange={(e) => setRows((x) => x.map((r) => (r.routineId === row.routineId ? { ...r, name: e.target.value } : r)))} />
            </label>
            <button type="button" aria-label={`Move day ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>
              ↑ Up
            </button>
            <button type="button" aria-label={`Move day ${i + 1} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
              ↓ Down
            </button>
            <button
              type="button"
              aria-label={`Edit exercises of day ${i + 1}`}
              onClick={async () => {
                const r = routines.find((x) => x.id === row.routineId)
                if (r && (await save())) onEditExercises({ ...r, name: row.name.trim() || r.name })
              }}
            >
              Exercises
            </button>
            <button type="button" aria-label={`Remove day ${i + 1}`} disabled={rows.length === 1} onClick={() => setRows((r) => r.filter((_, k) => k !== i))}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => void addDay()}>
        + Add a day
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button type="button" className="primary" onClick={async () => (await save()) && onClose()}>
        Save plan
      </button>
    </section>
  )
}
