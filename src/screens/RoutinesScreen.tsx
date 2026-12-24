import { useCallback, useEffect, useState } from 'react'
import ConfirmDialog from '../components/ConfirmDialog'
import { ROUTINE_TEMPLATES } from '../data/routineTemplates'
import type { LibraryExercise } from '../data/libraryTypes'
import type { GymDb } from '../db/db'
import type { Profile, Program, Routine, RoutineItem } from '../db/types'
import { blankRoutine, copyTemplate, deleteRoutine, listRoutines, saveRoutine } from '../db/routineRepo'
import RoutineItemsEditor from '../components/RoutineItemsEditor'
import PlanBuilderScreen from './PlanBuilderScreen'
import AiRoutineScreen from './AiRoutineScreen'
import RoutineGuideScreen from './RoutineGuideScreen'
import { DAY_TYPES, dayTypeGroups, dayTypeLabel } from '../lib/dayTypes'
import { updateProfile } from '../db/profileRepo'
import { loadLibrary, searchLibrary } from '../lib/library'
import { activeProgram, currentDay, startProgram, stopProgram } from '../db/programRepo'
import ProgramSchedule from '../components/ProgramSchedule'
import PlanEditor from '../components/PlanEditor'
import WeekdayPicker from '../components/WeekdayPicker'
import { toDateKey } from '../lib/dateKey'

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
  const [askingAi, setAskingAi] = useState(false)
  const [building, setBuilding] = useState(false)
  const [program, setProgram] = useState<Program | undefined>()
  const [startDate, setStartDate] = useState(() => toDateKey(new Date()))
  const [trainer, setTrainer] = useState('')
  const [weekdays, setWeekdays] = useState<number[]>([])
  const [editingPlan, setEditingPlan] = useState(false)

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

  if (building) {
    return (
      <PlanBuilderScreen
        db={db}
        profile={profile}
        onCancel={() => setBuilding(false)}
        onDone={async (p) => {
          onProfileChange?.(p)
          setPlanName(p.planName ?? '')
          setBuilding(false)
          await reload()
        }}
      />
    )
  }

  if (askingAi) {
    return (
      <AiRoutineScreen
        db={db}
        profile={profile}
        lib={lib}
        onBack={() => setAskingAi(false)}
        onSaved={async () => {
          await reload()
          setAskingAi(false)
        }}
      />
    )
  }

  if (showHelp) {
    return (
      <RoutineGuideScreen
        onBack={() => setShowHelp(false)}
        onCreate={() => {
          setShowHelp(false)
          setBuilding(true)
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
        <RoutineItemsEditor db={db} items={editing.items} dayType={editing.dayType} lib={lib} onChange={(items) => setEditing({ ...editing, items })} />
        <button type="button" onClick={save}>
          Save routine
        </button>
      </section>
    )
  }

  if (editingPlan && program) {
    return <PlanEditor db={db} program={program} routines={routines} onClose={() => { setEditingPlan(false); void reload() }} onSaved={reload} onEditExercises={setEditing} />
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
            <ProgramSchedule db={db} program={program} routines={routines} onChanged={() => void reload()} />
            {routine && onStart && (
              <button type="button" className="primary" onClick={() => onStart(routine.id)}>
                Start today&apos;s workout
              </button>
            )}
            <button type="button" onClick={() => setEditingPlan(true)}>
              Edit plan
            </button>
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
      <button type="button" className="primary" onClick={() => setBuilding(true)}>
        Create a plan
      </button>{' '}
      <button type="button" onClick={() => setAskingAi(true)}>
        Plan with AI
      </button>{' '}
      <button type="button" onClick={() => setEditing(blankRoutine(profile.id))}>
        Build a day routine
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
      <h2>Templates</h2>
      <section className="card" aria-label="Program details">
        <label className="wide">
          Start date
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </label>
        <label className="wide">
          Trainer name (optional)
          <input value={trainer} maxLength={60} placeholder="For example: Rahul" onChange={(e) => setTrainer(e.target.value)} />
        </label>
        <WeekdayPicker value={weekdays} onChange={setWeekdays} />
        <p className="muted hint">Used when you tap &quot;Start as a program&quot;. With no days chosen, they are spread out for you.</p>
      </section>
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
                await startProgram(db, profile.id, t.id, 8, { startDate: startDate || undefined, trainer, weekdays })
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
