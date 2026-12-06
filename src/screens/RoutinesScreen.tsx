import { useCallback, useEffect, useState } from 'react'
import ConfirmDialog from '../components/ConfirmDialog'
import { ROUTINE_TEMPLATES } from '../data/routineTemplates'
import type { LibraryExercise } from '../data/libraryTypes'
import type { GymDb } from '../db/db'
import type { Profile, Program, Routine, RoutineItem } from '../db/types'
import { blankRoutine, copyTemplate, deleteRoutine, listRoutines, saveRoutine } from '../db/routineRepo'
import RoutineGuideScreen from './RoutineGuideScreen'
import { DAY_TYPES, dayTypeGroups, dayTypeLabel } from '../lib/dayTypes'
import { updateProfile } from '../db/profileRepo'
import { loadLibrary, searchLibrary } from '../lib/library'
import { activeProgram, currentDay, startProgram, stopProgram } from '../db/programRepo'

const clampInt = (v: string, min: number, max: number, fallback: number): number => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) && v.trim() !== '' ? Math.min(max, Math.max(min, n)) : fallback
}

interface Props {
  db: GymDb
  profile: Profile
  onBack: () => void
  /** Starts the routine in the Gym screen. */
  onStart?: (routineId: string) => void
  onProfileChange?: (p: Profile) => void
}

export default function RoutinesScreen({ db, profile, onBack, onStart, onProfileChange }: Props) {
  const [planName, setPlanName] = useState(profile.planName ?? '')
  const [goalText, setGoalText] = useState(profile.goalText ?? '')
  const [routines, setRoutines] = useState<Routine[]>([])
  const [lib, setLib] = useState<LibraryExercise[]>([])
  const [editing, setEditing] = useState<Routine | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Routine | null>(null)
  const [q, setQ] = useState('')
  const [error, setError] = useState('')
  const [showHelp, setShowHelp] = useState(false)
  const [program, setProgram] = useState<Program | undefined>()

  const reload = useCallback(async () => {
    setRoutines(await listRoutines(db, profile.id))
    setProgram(await activeProgram(db, profile.id))
  }, [db, profile.id])
  useEffect(() => {
    let cancelled = false
    listRoutines(db, profile.id).then((r) => !cancelled && setRoutines(r))
    activeProgram(db, profile.id).then((p) => !cancelled && setProgram(p))
    loadLibrary().then((l) => !cancelled && setLib(l))
    return () => {
      cancelled = true
    }
  }, [db, profile.id])

  const savePlan = async (patch: { planName?: string; goalText?: string }) => {
    const p = await updateProfile(db, patch)
    onProfileChange?.(p)
  }
  const patchItem = (i: number, p: Partial<RoutineItem>) =>
    setEditing((r) => (r ? { ...r, items: r.items.map((it, k) => (k === i ? { ...it, ...p } : it)) } : r))
  const move = (i: number, d: -1 | 1) =>
    setEditing((r) => {
      if (!r || i + d < 0 || i + d >= r.items.length) return r
      const items = [...r.items]
      ;[items[i], items[i + d]] = [items[i + d], items[i]]
      return { ...r, items }
    })
  const addExercise = (e: LibraryExercise) => {
    setEditing((r) => (r ? { ...r, items: [...r.items, { libId: e.libId, name: e.name, sets: 3, repsMin: 8, repsMax: 12, restSec: 90 }] } : r))
    setQ('')
  }

  const save = async () => {
    if (!editing) return
    setError('')
    try {
      await saveRoutine(db, editing)
      setEditing(null)
      await reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the routine.')
    }
  }

  if (showHelp) {
    return (
      <RoutineGuideScreen
        onBack={() => setShowHelp(false)}
        onCreate={() => {
          setShowHelp(false)
          setEditing(blankRoutine(profile.id))
        }}
      />
    )
  }

  if (editing) {
    const groups = dayTypeGroups(editing.dayType)
    const pool = groups.length ? lib.filter((e) => groups.includes(e.group)) : lib
    const results = q.trim() ? searchLibrary(pool, q).slice(0, 8) : groups.length ? pool.slice(0, 8) : []
    return (
      <section className="gym">
        <button type="button" onClick={() => setEditing(null)}>
          Back
        </button>
        <h1>Edit routine</h1>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <label>
          Routine name
          <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
        </label>
        <label>
          Day type
          <select value={editing.dayType ?? ''} onChange={(e) => setEditing({ ...editing, dayType: e.target.value || undefined })}>
            <option value="">Not set</option>
            {DAY_TYPES.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <ul className="sheet-list">
          {editing.items.map((it, i) => (
            <li key={`${it.libId ?? it.name}-${i}`}>
              <strong>{it.name ?? 'Exercise'}</strong>{' '}
              <label>
                Sets for {it.name}
                <input inputMode="numeric" value={it.sets} onChange={(e) => patchItem(i, { sets: clampInt(e.target.value, 1, 20, it.sets) })} />
              </label>{' '}
              <label>
                Min reps for {it.name}
                <input inputMode="numeric" value={it.repsMin} onChange={(e) => { const v = clampInt(e.target.value, 1, 100, it.repsMin); patchItem(i, { repsMin: v, repsMax: Math.max(v, it.repsMax) }) }} />
              </label>{' '}
              <label>
                Max reps for {it.name}
                <input inputMode="numeric" value={it.repsMax} onChange={(e) => patchItem(i, { repsMax: Math.max(it.repsMin, clampInt(e.target.value, 1, 100, it.repsMax)) })} />
              </label>{' '}
              <button type="button" aria-label={`Move ${it.name} up`} onClick={() => move(i, -1)}>
                Up
              </button>{' '}
              <button type="button" aria-label={`Move ${it.name} down`} onClick={() => move(i, 1)}>
                Down
              </button>{' '}
              <button type="button" aria-label={`Remove ${it.name}`} onClick={() => setEditing({ ...editing, items: editing.items.filter((_, k) => k !== i) })}>
                Remove
              </button>
            </li>
          ))}
        </ul>
        {editing.items.length === 0 && <p className="muted">No exercises yet. Search below to add some.</p>}
        <label>
          Add exercise
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the library" />
        </label>
        <ul className="sheet-list">
          {results.map((e) => (
            <li key={e.libId}>
              <button type="button" onClick={() => addExercise(e)}>
                Add {e.name}
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={save}>
          Save routine
        </button>
      </section>
    )
  }

  return (
    <section className="gym">
      <button type="button" onClick={onBack}>
        Back
      </button>
      <h1>Routines</h1>
      {confirmDelete && (
        <ConfirmDialog
          message={`Delete "${confirmDelete.name}"? Your logged workouts are not affected.`}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={async () => {
            await deleteRoutine(db, confirmDelete.id)
            setConfirmDelete(null)
            await reload()
          }}
        />
      )}
      {program && (() => {
        const day = currentDay(program)
        const routine = routines.find((r) => r.id === day?.routineId)
        return (
          <section className="card" aria-label="Active program">
            <h2>{program.name}</h2>
            <p className="muted">
              Week {program.currentPos.week} of {program.weeks}, day {program.currentPos.dayNo}
            </p>
            {routine && <p>Next: {routine.name}</p>}
            {routine && onStart && (
              <button type="button" className="primary" onClick={() => onStart(routine.id)}>
                Start today&apos;s workout
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await stopProgram(db, program.id)
                await reload()
              }}
            >
              Stop program
            </button>
          </section>
        )
      })()}
      <section className="card" aria-label="My plan">
        <label className="wide">
          Plan name
          <input
            value={planName}
            maxLength={60}
            placeholder="My plan"
            onChange={(e) => setPlanName(e.target.value)}
            onBlur={() => void savePlan({ planName: planName.trim() || undefined })}
          />
        </label>
        <label className="wide">
          My goal
          <input
            value={goalText}
            maxLength={80}
            placeholder="For example: Reach 80 kg"
            onChange={(e) => setGoalText(e.target.value)}
            onBlur={() => void savePlan({ goalText: goalText.trim() || undefined })}
          />
        </label>
        <p className="muted hint">Your days (Push, Pull, Legs and so on) are listed below.</p>
      </section>
      <button type="button" onClick={() => setShowHelp(true)}>
        How to create a routine
      </button>
      <h2>My routines</h2>
      {routines.length === 0 && <p className="muted">You have no routines yet. Add a template below or create your own.</p>}
      <ul className="sheet-list">
        {routines.map((r) => (
          <li key={r.id}>
            <strong>{r.name}</strong>{' '}
            <span className="muted">{[dayTypeLabel(r.dayType), `${r.items.length} exercises`].filter(Boolean).join(' · ')}</span>{' '}
            {onStart && (
              <button type="button" aria-label={`Start ${r.name}`} onClick={() => onStart(r.id)}>
                Start
              </button>
            )}{' '}
            <button type="button" aria-label={`Edit ${r.name}`} onClick={() => setEditing(r)}>
              Edit
            </button>{' '}
            <button type="button" aria-label={`Delete ${r.name}`} onClick={() => setConfirmDelete(r)}>
              Delete
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setEditing(blankRoutine(profile.id))}>
        Create a routine
      </button>
      <h2>Templates</h2>
      <ul className="sheet-list">
        {ROUTINE_TEMPLATES.map((t) => (
          <li key={t.id}>
            <strong>{t.name}</strong>
            <p className="muted">
              {t.description} {t.equipment}, {t.level}.
            </p>
            <p>{t.why}</p>
            <button
              type="button"
              aria-label={`Add ${t.name}`}
              onClick={async () => {
                await copyTemplate(db, profile.id, t.id)
                await reload()
              }}
            >
              Add to my routines
            </button>{' '}
            <button
              type="button"
              aria-label={`Start ${t.name} as a program`}
              onClick={async () => {
                await startProgram(db, profile.id, t.id)
                await reload()
              }}
            >
              Start as a program
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
