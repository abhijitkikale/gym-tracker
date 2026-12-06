import { useEffect, useState } from 'react'
import type { GymDb } from '../db/db'
import { resolveRoutineItems, type ResolvedItem } from '../db/routineRepo'
import { advanceProgram } from '../db/programRepo'
import { finishSession, startSession } from '../db/sessionRepo'
import type { Profile, Routine, Session, SetEntry } from '../db/types'
import { loadLibrary } from '../lib/library'
import { progressionHint } from '../lib/plates'
import { lastTime } from '../db/workoutRepo'
import { newRecords, volumeKg, type NewRecord } from '../lib/summary'
import { kgToDisplay } from '../lib/units'

interface Props {
  db: GymDb
  profile: Profile
  routineId: string
  date: string
  /** The day's logged sets, kept current by the Gym screen. */
  sets: SetEntry[]
  onSelectExercise: (exerciseId: string) => void
  onSession?: (sessionId: string) => void
  /** Called after exercise rows were created, so the Gym screen can refresh its list. */
  onExercisesChanged?: () => void
}

interface Summary {
  minutes: number
  setCount: number
  volume: number
  records: (NewRecord & { name: string })[]
}

const r1 = (n: number) => Math.round(n * 10) / 10

/** The routine's exercise list with progress, and the finish summary. */
export default function RoutinePanel({ db, profile, routineId, date, sets, onSelectExercise, onSession, onExercisesChanged }: Props) {
  const [routine, setRoutine] = useState<Routine | null | undefined>(undefined)
  const [items, setItems] = useState<ResolvedItem[]>([])
  const [session, setSession] = useState<Session | null>(null)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [hints, setHints] = useState<Record<number, string>>({})
  const unit = profile.weightUnit

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const r = (await db.routines.get(routineId)) ?? null
      if (cancelled) return
      setRoutine(r)
      if (!r) return
      const resolved = await resolveRoutineItems(db, r, await loadLibrary())
      const s = await startSession(db, profile.id, date, r.id, r.name)
      if (cancelled) return
      const found: Record<number, string> = {}
      for (const [i, it] of resolved.entries()) {
        if (!it.exercise) continue
        const h = progressionHint(await lastTime(db, profile.id, it.exercise.id, date), it.item, profile.weightUnit)
        if (h) found[i] = h
      }
      if (cancelled) return
      setHints(found)
      setItems(resolved)
      setSession(s)
      onSession?.(s.id)
      onExercisesChanged?.()
    })().catch(() => {})
    return () => {
      cancelled = true
    }
    // The callbacks are intentionally not dependencies: they only report results.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, profile.id, routineId, date])

  if (routine === undefined) return null
  if (routine === null) return <p className="muted">That routine no longer exists. Pick an exercise below to log a workout.</p>

  const doneFor = (exerciseId?: string) => (exerciseId ? sets.filter((s) => s.exerciseId === exerciseId && !s.warmup).length : 0)

  const finish = async () => {
    if (!session) return
    await finishSession(db, session.id)
    await advanceProgram(db, profile.id, routineId)
    const ids = items.map((i) => i.exercise?.id).filter((x): x is string => !!x)
    const mine = sets.filter((s) => ids.includes(s.exerciseId))
    const earlier = await db.sets
      .where('profileId')
      .equals(profile.id)
      .filter((s) => s.date < date && ids.includes(s.exerciseId))
      .toArray()
    const nameFor = (id: string) => items.find((i) => i.exercise?.id === id)?.name ?? id
    setSummary({
      minutes: Math.max(1, Math.round((Date.now() - Date.parse(session.startedAt)) / 60_000)),
      setCount: mine.filter((s) => !s.warmup).length,
      volume: volumeKg(mine),
      records: newRecords(mine, earlier).map((r) => ({ ...r, name: nameFor(r.exerciseId) })),
    })
  }

  if (summary) {
    return (
      <section className="card" aria-label="Workout summary">
        <h2>Workout complete</h2>
        <ul className="sheet-list">
          <li>Time: {summary.minutes} min</li>
          <li>Sets: {summary.setCount}</li>
          <li>
            Volume: {Math.round(kgToDisplay(summary.volume, unit))} {unit}
          </li>
        </ul>
        {summary.records.length > 0 ? (
          <>
            <h3>New records</h3>
            <ul>
              {summary.records.map((r, i) => (
                <li key={i}>
                  {r.name}: best {r.kind === 'weight' ? 'weight' : 'estimated 1RM'} {r1(kgToDisplay(r.value, unit))} {unit}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="muted">No new records this time. Keep going.</p>
        )}
        <button type="button" onClick={() => setSummary(null)}>
          Close
        </button>
      </section>
    )
  }

  return (
    <section className="card" aria-label="Routine">
      <h2>{routine.name}</h2>
      <ul className="sheet-list">
        {items.map((it, i) => (
          <li key={`${it.name}-${i}`}>
            <strong>{it.name}</strong>{' '}
            <span className="muted">
              {doneFor(it.exercise?.id)} of {it.item.sets} sets · {it.item.repsMin === it.item.repsMax ? it.item.repsMin : `${it.item.repsMin}-${it.item.repsMax}`} reps
            </span>
            <button type="button" disabled={!it.exercise} aria-label={`Log ${it.name}`} onClick={() => it.exercise && onSelectExercise(it.exercise.id)}>
              Log
            </button>
            {hints[i] && <p className="muted hint">{hints[i]}</p>}
          </li>
        ))}
      </ul>
      <button type="button" className="primary" onClick={finish}>
        Finish workout
      </button>
    </section>
  )
}
