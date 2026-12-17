import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { usePersisted } from '../lib/persist'
import type { GymDb } from '../db/db'
import { ensureExerciseForLib, listExercises } from '../db/exerciseRepo'
import type { LibraryExercise } from '../data/libraryTypes'
import { findByLibId, loadLibrary } from '../lib/library'
import type { GymOpen } from '../lib/gymOpen'
import RoutinePanel, { FREE_ROUTINE } from '../components/RoutinePanel'
import PlateCalculator from '../components/PlateCalculator'
import { blankRoutine, listRoutines, saveRoutine } from '../db/routineRepo'
import { DAY_TYPES, dayTypeLabel } from '../lib/dayTypes'
import { activeProgram, dayOn } from '../db/programRepo'
import ExerciseDetail from '../components/ExerciseDetail'
import { routineItemsFromSets } from '../lib/summary'
import WalkMap from '../components/WalkMap'
import type { CardioEntry, Exercise, Profile, Routine, SetEntry } from '../db/types'
import {
  addCardio,
  addSet,
  deleteCardio,
  deleteSet,
  lastTime,
  listCardio,
  listSets,
  updateSet,
  type CardioFields,
  cleanExtras,
} from '../db/workoutRepo'
import { PhotoSlice } from '../components/Photo'
import { photos } from '../assets/photos'
import RepCounterPanel from '../components/RepCounterPanel'
import { GROUP_OPTIONS, type GroupFilter } from '../lib/groups'
import ExercisePicker from '../components/ExercisePicker'
import ExerciseLinks from '../components/ExerciseLinks'
import { matchExercise } from '../lib/matchExercise'
import { finishSession, startSession } from '../db/sessionRepo'
import { displayToKg, kgToDisplay } from '../lib/units'
import { volumeKg } from '../lib/summary'
import { parsePositive } from '../lib/validate'
import { keepAwake } from '../lib/wakeLock'
import VoiceSheet from '../components/VoiceSheet'
import { parseSet, parseSetHint } from '../voice/parseSet'
import { createWebSpeechEngine, isInsecureOrigin, voiceBlockedMessage, type SpeechEngine } from '../voice/speech'
import { useVoiceCapture } from '../voice/useVoiceCapture'

const MAX_KG = 1000
const MAX_REPS = 200
const GROUP_KEY = 'gym.exerciseGroup'

function loadGroup(): GroupFilter {
  try {
    const v = localStorage.getItem(GROUP_KEY)
    return GROUP_OPTIONS.some((o) => o.value === v) ? (v as GroupFilter) : 'all'
  } catch {
    return 'all'
  }
}

interface Props {
  db: GymDb
  profile: Profile
  /** local YYYY-MM-DD */
  date: string
  onBack: () => void
  /** Opens the walk tracker; it returns here afterwards. */
  onOpenWalk?: () => void
  /** Optional start instructions (an exercise to select, a routine to run). */
  open?: GymOpen
  /** Reports the routine being done, so the app can reopen on it. */
  onRoutineChange?: (routineId: string | undefined) => void
  /** Injectable for tests; defaults to the Web Speech engine. */
  engine?: SpeechEngine
}

interface Pending {
  weightKg: number
  reps: number
  /** spoken set number, if any */
  setNo?: number
}

const CARDIO_FIELDS: { key: keyof CardioFields; label: string; max: number }[] = [
  { key: 'minutes', label: 'Minutes', max: 1000 },
  { key: 'km', label: 'Km', max: 1000 },
  { key: 'kcal', label: 'Kcal', max: 20000 },
  { key: 'speed', label: 'Speed', max: 200 },
  { key: 'incline', label: 'Incline', max: 100 },
  { key: 'bpm', label: 'Bpm', max: 300 },
]

const SET_HELP = {
  title: 'Say your set',
  instructions:
    'Say the weight and reps, for example: "60 kilos 10 reps" or "first set 60 kilos 10 reps" or "20 kg for 12". Say the number then kilos or kg or pounds, then the reps count then reps or times.',
  examples: ['60 kilos 10 reps', 'first set 60 kilos 10 reps', '20 kg for 12'],
}
const EXERCISE_HELP = {
  title: 'Say the exercise name',
  instructions: 'Say the name of the exercise, for example:',
  examples: ['bench press', 'lat pulldown'],
}

/** Validates typed weight (display unit) and reps; returns values or an error message. */
function validateSet(
  weight: string,
  reps: string,
  profile: Profile,
): { weightKg: number; reps: number } | { error: string } {
  const unit = profile.weightUnit
  const w = parsePositive(weight, kgToDisplay(MAX_KG, unit))
  if (w === null) return { error: `Weight must be a number above 0 and at most ${kgToDisplay(MAX_KG, unit)} ${unit}.` }
  const r = parsePositive(reps, MAX_REPS)
  if (r === null || !Number.isInteger(r)) return { error: `Reps must be a whole number from 1 to ${MAX_REPS}.` }
  const weightKg = displayToKg(w, unit)
  if (!(weightKg > 0)) return { error: 'Weight is too small.' }
  return { weightKg, reps: r }
}

export default function GymScreen({ db, profile, date, onBack, onOpenWalk, engine, open, onRoutineChange }: Props) {
  const speech = useMemo(() => engine ?? createWebSpeechEngine(), [engine])
  const micAvailable = speech.isAvailable()
  const unit = profile.weightUnit
  const voice = useVoiceCapture(speech, profile.voiceLang)
  const [voiceKind, setVoiceKind] = useState<'set' | 'exercise'>('set')

  const [exercises, setExercises] = useState<Exercise[]>([])
  const [library, setLibrary] = useState<LibraryExercise[]>([])
  const [sessionId, setSessionId] = useState<string | undefined>()
  const [warmup, setWarmup] = useState(false)
  const [rpe, setRpe] = usePersisted(`gym.rpe.${date}`, '')
  const [note, setNote] = usePersisted(`gym.note.${date}`, '')
  const [routineSaved, setRoutineSaved] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveName, setSaveName] = useState('')
  const [saveType, setSaveType] = useState('')
  const [routines, setRoutines] = useState<Routine[]>([])
  const [routineId, setRoutineId] = useState<string | undefined>(open?.routineId)
  useEffect(() => {
    onRoutineChange?.(routineId)
  }, [routineId]) // eslint-disable-line react-hooks/exhaustive-deps
  const [showGuide, setShowGuide] = useState(false)
  const [exerciseId, setExerciseId] = useState('')
  const [dayType, setDayType] = usePersisted(`gym.type.${date}`, '')
  /** Exercises ticked for this free workout, like a routine's list. */
  const [planIds, setPlanIds] = usePersisted<string[]>(`gym.plan.${date}`, [])
  const [group, setGroup] = useState<GroupFilter>(loadGroup)
  // No day type chosen yet: start from today's planned day so its options show straight away.
  useEffect(() => {
    if (dayType) return
    let cancelled = false
    Promise.all([activeProgram(db, profile.id), listRoutines(db, profile.id)])
      .then(([p, rs]) => {
        const rid = dayOn(p, date)?.routineId
        const t = rs.find((r) => r.id === rid)?.dayType
        if (!cancelled && t) setDayType(t)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, profile.id, date])
  const [sets, setSets] = useState<SetEntry[]>([])
  const [cardio, setCardio] = useState<CardioEntry[]>([])
  const [last, setLast] = useState<SetEntry[] | null>(null)

  const [weight, setWeight] = usePersisted(`gym.weight.${date}`, '')
  const [reps, setReps] = usePersisted(`gym.reps.${date}`, '')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [pending, setPending] = useState<Pending | null>(null)
  const [choices, setChoices] = useState<Exercise[]>([])
  const [edit, setEdit] = useState<{ id: string; weight: string; reps: string } | null>(null)
  const [editError, setEditError] = useState('')
  const [counterError, setCounterError] = useState('')
  const busy = useRef(false)
  const lastCounted = useRef({ key: '', at: 0 })

  const [cardioId, setCardioId] = useState('')
  const [cardioVals, setCardioVals] = useState<Record<string, string>>({})
  const [cardioError, setCardioError] = useState('')
  const [routeOpen, setRouteOpen] = useState<string | null>(null)
  /** Cardio exercises logged with weights today (for example kettlebell work). */
  const [weightedIds, setWeightedIds] = usePersisted<string[]>(`gym.weighted.${date}`, [])
  const [freeMins, setFreeMins] = useState('')
  const [finishedFree, setFinishedFree] = useState(false)

  const strength = useMemo(() => exercises.filter((e) => e.group !== 'cardio'), [exercises])
  /** Picker list only: voice matching always searches all of `strength`. */
  const shown = useMemo(() => (group === 'all' ? strength : strength.filter((e) => e.group === group)), [strength, group])
  /** Library exercises of the chosen group that have no row yet, so every group has exercises to pick. */
  const libOptions = useMemo(() => {
    if (group === 'all' || group === 'cardio') return []
    const linked = new Set(exercises.map((e) => e.libId).filter(Boolean))
    return library.filter((e) => e.group === group && !linked.has(e.libId))
  }, [library, exercises, group])
  const cardioExercises = useMemo(() => exercises.filter((e) => e.group === 'cardio'), [exercises])
  const nameOf = useCallback((id: string) => exercises.find((e) => e.id === id)?.name ?? id, [exercises])

  const reload = useCallback(async () => {
    const [s, c] = await Promise.all([listSets(db, profile.id, date), listCardio(db, profile.id, date)])
    setSets(s)
    setCardio(c)
  }, [db, profile.id, date])

  useEffect(() => {
    window.scrollTo(0, 0)
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
    document.querySelector('main')?.scrollTo?.(0, 0)
  }, [])

  useEffect(() => {
    let cancelled = false
    listRoutines(db, profile.id).then((r) => !cancelled && setRoutines(r)).catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, profile.id])

  useEffect(() => {
    let cancelled = false
    loadLibrary().then((lib) => {
      if (!cancelled) setLibrary(lib)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    listExercises(db).then((list) => {
      if (!cancelled) setExercises(list)
    })
    reload().catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, reload])

  useEffect(() => {
    let cancelled = false
    if (!exerciseId) {
      setLast(null)
      return
    }
    lastTime(db, profile.id, exerciseId, date).then((l) => {
      if (!cancelled) setLast(l)
    })
    return () => {
      cancelled = true
    }
  }, [db, profile.id, exerciseId, date])

  useEffect(() => {
    let released = false
    let release: (() => void) | undefined
    keepAwake().then((r) => {
      if (released) r()
      else release = r
    })
    return () => {
      released = true
      release?.()
    }
  }, [])

  const changeGroup = (g: GroupFilter) => {
    setGroup(g)
    try {
      localStorage.setItem(GROUP_KEY, g)
    } catch {
      /* storage unavailable: filter just is not remembered */
    }
    const current = exercises.find((e) => e.id === exerciseId)
    if (current && g !== 'all' && current.group !== g) {
      setExerciseId('')
      setPending(null)
    }
  }

  const selectExercise = (id: string) => {
    const picked = exercises.find((e) => e.id === id)
    if (picked && group !== 'all' && picked.group !== group) setGroup(picked.group)
    setExerciseId(id)
    setChoices([])
    setPending(null)
    setError('')
    setInfo('')
  }

  // Select the exercise another screen asked for, once the list has loaded.
  const [openedFor, setOpenedFor] = useState('')
  useEffect(() => {
    const id = open?.exerciseId
    if (id && openedFor !== id && exercises.some((e) => e.id === id)) {
      setOpenedFor(id)
      selectExercise(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open?.exerciseId, exercises])

  const nextSetNo = sets.filter((s) => s.exerciseId === exerciseId).length + 1
  const spoken = pending?.setNo
  const shownSetNo = spoken !== undefined && spoken >= 1 && spoken <= nextSetNo ? spoken : nextSetNo

  /** A voice match may be a library exercise with no row yet: create it, then select it. */
  async function chooseMatched(ex: Exercise) {
    if (exercises.some((e) => e.id === ex.id)) return selectExercise(ex.id)
    const entry = ex.libId ? findByLibId(library, ex.libId) : undefined
    if (!entry) return
    const row = await ensureExerciseForLib(db, entry)
    setExercises(await listExercises(db))
    selectExercise(row.id)
  }

  async function sayExercise() {
    setInfo('')
    setVoiceKind('exercise')
    const text = await voice.listen()
    if (text === null) return
    const m = matchExercise(text, strength, library)
    if (!m) return voice.reject(text, "I couldn't match that exercise. Try again, or pick one from the list.")
    voice.close()
    if (m.alternatives.length) {
      setChoices([m.exercise, ...m.alternatives])
      setInfo('Did you mean one of these?')
    } else {
      void chooseMatched(m.exercise)
    }
  }

  async function saySet() {
    setInfo('')
    setError('')
    setVoiceKind('set')
    const text = await voice.listen()
    if (text === null) return
    const parsed = parseSet(text, unit)
    if (!parsed) {
      // Prefill only what was clear; the person completes the rest by typing.
      const hint = parseSetHint(text, unit)
      setPending(null)
      setWeight(hint.weightKg ? String(kgToDisplay(hint.weightKg, unit)) : '')
      setReps(hint.reps ? String(hint.reps) : '')
      return voice.reject(text, "I couldn't understand that. Say the number then kilos, then the reps count then reps.")
    }
    voice.close()
    setPending({ weightKg: parsed.weightKg, reps: parsed.reps, setNo: parsed.setNo })
  }

  const setExtras = () => cleanExtras({ sessionId, warmup, rpe: rpe.trim() ? Number(rpe) : undefined, note })

  async function confirmPending() {
    if (!pending || !exerciseId || busy.current) return
    const p = pending
    busy.current = true
    setPending(null)
    try {
      await addSet(db, profile.id, date, exerciseId, p.weightKg, p.reps, p.setNo, setExtras())
      await reload()
    } finally {
      busy.current = false
    }
  }

  function editPending() {
    if (!pending) return
    setWeight(String(kgToDisplay(pending.weightKg, unit)))
    setReps(String(pending.reps))
    setPending(null)
  }

  async function addTyped() {
    if (busy.current) return
    const v = validateSet(weight, reps, profile)
    if ('error' in v) {
      setError(v.error)
      return
    }
    setError('')
    busy.current = true
    try {
      await addSet(db, profile.id, date, exerciseId, v.weightKg, v.reps, undefined, setExtras())
      setWeight('')
      setReps('')
      setWarmup(false)
      setRpe('')
      setNote('')
      await reload()
    } finally {
      busy.current = false
    }
  }

  async function saveCountedSet(countedReps: number): Promise<boolean> {
    if (busy.current) return false
    if (!exerciseId) {
      setCounterError('Choose an exercise before saving the set.')
      return false
    }
    const w = parsePositive(weight, kgToDisplay(MAX_KG, unit))
    const weightKg = w === null ? 0 : displayToKg(w, unit)
    if (!(weightKg > 0)) {
      setCounterError(`Enter a valid weight (above 0, at most ${kgToDisplay(MAX_KG, unit)} ${unit}) before saving the set.`)
      return false
    }
    setCounterError('')
    // A double tap sends the same set twice within a moment: ignore the repeat.
    const key = `${exerciseId}|${weightKg}|${countedReps}`
    const nowMs = Date.now()
    if (lastCounted.current.key === key && nowMs - lastCounted.current.at < 700) return false
    lastCounted.current = { key, at: nowMs }
    busy.current = true
    try {
      await addSet(db, profile.id, date, exerciseId, weightKg, countedReps, undefined, setExtras())
      await reload()
      return true
    } finally {
      busy.current = false
    }
  }

  async function saveEdit() {
    if (!edit) return
    const v = validateSet(edit.weight, edit.reps, profile)
    if ('error' in v) {
      setEditError(v.error)
      return
    }
    const stored = sets.find((x) => x.id === edit.id)
    const weightKg =
      stored && edit.weight.trim() === String(kgToDisplay(stored.weightKg, unit)) ? stored.weightKg : v.weightKg
    await updateSet(db, edit.id, { weightKg, reps: v.reps })
    setEdit(null)
    setEditError('')
    await reload()
  }

  async function removeSet(id: string) {
    await deleteSet(db, id)
    await reload()
  }

  async function saveCardio() {
    if (!cardioId) {
      setCardioError('Choose a cardio exercise.')
      return
    }
    const fields: Partial<CardioFields> = {}
    for (const f of CARDIO_FIELDS) {
      const raw = (cardioVals[f.key] ?? '').trim()
      if (!raw) continue
      const n = parsePositive(raw, f.max)
      if (n === null) {
        setCardioError(`${f.label} must be a number above 0 and at most ${f.max}.`)
        return
      }
      fields[f.key] = n
    }
    if (!Object.keys(fields).length) {
      setCardioError('Enter at least one value.')
      return
    }
    setCardioError('')
    await addCardio(db, profile.id, date, cardioId, fields)
    setCardioVals({})
    await reload()
  }

  async function removeCardio(id: string) {
    await deleteCardio(db, id)
    await reload()
  }

  const refreshExercises = useCallback(() => {
    listExercises(db).then(setExercises).catch(() => {})
  }, [db])

  async function saveAsRoutine() {
    const items = routineItemsFromSets(sets, exercises)
    const name = saveName.trim()
    if (!items.length || !name) return
    await saveRoutine(db, { ...blankRoutine(profile.id, name), dayType: saveType || undefined, items })
    setRoutineSaved(name)
    setSaving(false)
    listRoutines(db, profile.id).then(setRoutines).catch(() => {})
  }

  /** Tick adds an exercise to today's list and opens it for logging; ticking again removes it (unless sets are logged). */
  const toggleToday = (id: string, forceAdd = false) => {
    // Functional updates: two quick ticks must not overwrite each other.
    if (planIds.includes(id) && !forceAdd) {
      if (sets.some((s) => s.exerciseId === id)) return selectExercise(id)
      setPlanIds((p) => p.filter((i) => i !== id))
      if (exerciseId === id) setExerciseId('')
      return
    }
    setPlanIds((p) => (p.includes(id) ? p : [...p, id]))
    selectExercise(id)
  }
  const todays = useMemo(() => {
    const ids = [...planIds, ...sets.map((s) => s.exerciseId)]
    return [...new Set(ids)].map((id) => exercises.find((x) => x.id === id)).filter((x): x is Exercise => !!x)
  }, [planIds, sets, exercises])

  const setsByExercise = useMemo(() => {
    const groups = new Map<string, SetEntry[]>()
    for (const s of sets) groups.set(s.exerciseId, [...(groups.get(s.exerciseId) ?? []), s])
    return [...groups.entries()]
  }, [sets])

  const doneToday = (id: string) => sets.some((s) => s.exerciseId === id) || cardio.some((c) => c.exerciseId === id)
  const allFreeDone = !routineId && planIds.length > 0 && planIds.every(doneToday)
  if (finishedFree) {
    const working = sets.filter((s) => !s.warmup)
    const mins = cardio.reduce((t, c) => t + (c.minutes ?? 0), 0)
    return (
      <section className="gym">
        <div className="card" aria-label="Workout summary">
          <h2>Workout complete</h2>
          <ul className="sheet-list">
            <li>Exercises: {new Set([...sets.map((s) => s.exerciseId), ...cardio.map((c) => c.exerciseId)]).size}</li>
            <li>Sets: {working.length}</li>
            <li>
              Volume: {Math.round(kgToDisplay(volumeKg(sets), profile.weightUnit))} {profile.weightUnit}
            </li>
            {mins > 0 && <li>Cardio: {Math.round(mins)} min</li>}
          </ul>
          <button type="button" className="primary" onClick={onBack}>Back</button>
          <button type="button" onClick={() => setFinishedFree(false)}>Add more exercises</button>
        </div>
      </section>
    )
  }

  if (showGuide && exerciseId) {
    const row = exercises.find((e) => e.id === exerciseId)
    const entry = row?.libId ? findByLibId(library, row.libId) : undefined
    return <ExerciseDetail db={db} profile={profile} entry={entry} row={row} onBack={() => setShowGuide(false)} />
  }

  return (
    <section className="gym">
      <button type="button" onClick={onBack}>Back</button>
      <h1>{date}</h1>

      {routineId && (
        <RoutinePanel
          db={db}
          profile={profile}
          routineId={routineId}
          date={date}
          cardio={cardio}
          sets={sets}
          onChanged={() => void reload()}
          onChangeRoutine={setRoutineId}
          onSession={setSessionId}
          onDiscarded={() => void reload().then(onBack)}
          onExercisesChanged={refreshExercises}
        />
      )}

      {!routineId && (
        <RoutinePanel
          db={db}
          profile={profile}
          routineId={FREE_ROUTINE}
          date={date}
          cardio={cardio}
          sets={sets}
          onChanged={() => void reload()}
          onExercisesChanged={refreshExercises}
          onDiscarded={() => void reload().then(onBack)}
        />
      )}

      {!routineId && routines.length > 0 && (
        <div className="card">
          <h2>{profile.planName || 'Or start a standard routine'}</h2>
          {profile.goalText && <p><strong>My goal:</strong> {profile.goalText}</p>}
          <ul className="sheet-list">
            {routines.map((r) => (
              <li key={r.id}>
                <strong>{r.name}</strong>{' '}
                <span className="muted">{[dayTypeLabel(r.dayType), `${r.items.length} exercises`].filter(Boolean).join(' · ')}</span>{' '}
                <button type="button" aria-label={`Start ${r.name}`} onClick={() => setRoutineId(r.id)}>Start</button>
              </li>
            ))}
          </ul>
          <p className="muted hint">Add or edit routines under More, then Routines.</p>
        </div>
      )}

      <details className="card advanced-log">
        <summary>Advanced logging: voice, rep counter, plate calculator</summary>
      <div className="card" aria-label="Choose an exercise">
        <h2>Choose exercises</h2>
        {todays.length > 0 && (
          <>
            <p className="muted">Your exercises today. Tap one to log it.</p>
            <div className="chip-row" role="group" aria-label="Today's exercises">
              {todays.map((x) => (
                <button key={x.id} type="button" aria-pressed={x.id === exerciseId} onClick={() => selectExercise(x.id)}>
                  {x.name}
                </button>
              ))}
            </div>
            {allFreeDone && (
              <div className="card" role="status">
                <p className="empty empty-ok">All your exercises are done.</p>
                <button type="button" className="primary" onClick={async () => {
                    const ses = await startSession(db, profile.id, date, undefined, 'Free workout')
                    await finishSession(db, ses.id)
                    setFinishedFree(true)
                  }}>
                  Finish workout for the day
                </button>
                <p className="muted">Or tick more exercises below to keep going.</p>
              </div>
            )}
            {exerciseId && planIds.includes(exerciseId) && !sets.some((s) => s.exerciseId === exerciseId) && (
              <button type="button" aria-label="Remove this exercise from today" onClick={() => { setPlanIds(planIds.filter((i) => i !== exerciseId)); setExerciseId('') }}>
                Remove exercise
              </button>
            )}
          </>
        )}
        <ExercisePicker
          db={db}
          lib={library}
          mode="many"
          dayType={dayType}
          onDayType={setDayType}
          isPicked={(e) => planIds.some((id) => exercises.find((x) => x.id === id)?.libId === e.libId)}
          onPick={(e) =>
            void ensureExerciseForLib(db, e).then(async (row) => {
              setExercises(await listExercises(db))
              toggleToday(row.id)
            })
          }
          own={exercises.filter((x) => !x.libId).map((x) => ({ id: x.id, name: x.name }))}
          onPickOwn={toggleToday}
          isOwnPicked={(id) => planIds.includes(id)}
          onCreated={(row) =>
            void listExercises(db).then((l) => {
              setExercises(l)
              toggleToday(row.id, true)
            })
          }
        />
      </div>
      <details className="card classic-pick">
        <summary>Or pick from a plain list</summary>
        <label className="wide">
          Muscle group
          <select value={group} onChange={(e) => changeGroup(e.target.value as GroupFilter)}>
            {GROUP_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        <label className="wide">
          Exercise
          <select
            value={exerciseId}
            onChange={(e) => {
              const v = e.target.value
              const entry = libOptions.find((x) => x.libId === v)
              if (entry) void ensureExerciseForLib(db, entry).then(async (row) => {
                setExercises(await listExercises(db))
                selectExercise(row.id)
              })
              else selectExercise(v)
            }}
          >
            <option value="">Choose…</option>
            {shown.map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
            {libOptions.map((e) => (
              <option key={e.libId} value={e.libId}>{e.name}</option>
            ))}
          </select>
        </label>
        {group === 'cardio' && <p className="muted hint">Log cardio in the Cardio section below.</p>}
        {micAvailable && (
          <button type="button" onClick={sayExercise}>Say exercise</button>
        )}
        {(!micAvailable || isInsecureOrigin()) && <p className="muted hint">{voiceBlockedMessage()}</p>}
        {choices.length > 0 && (
          <div className="chip-row">
            {choices.map((c) => (
              <button key={c.id} type="button" onClick={() => void chooseMatched(c)}>{c.name}</button>
            ))}
          </div>
        )}
        {info && <p className="muted">{info}</p>}
      </details>

      {exerciseId && (
        <div className="card">
          <h2>{nameOf(exerciseId)}</h2>
          {(() => {
            const row = exercises.find((x) => x.id === exerciseId)
            const entry = row?.libId ? findByLibId(library, row.libId) : undefined
            return <ExerciseLinks name={nameOf(exerciseId)} muscle={entry?.primary[0]} group={row?.group} videoUrl={row?.videoUrl} db={db} libId={row?.libId} />
          })()}
          <p className="muted">
            {last
              ? `Last time: ${last.map((s) => `${kgToDisplay(s.weightKg, unit)} ${unit} × ${s.reps}`).join(', ')}`
              : 'Last time: no previous sets'}
          </p>

          {exercises.find((x) => x.id === exerciseId)?.group === 'cardio' && !weightedIds.includes(exerciseId) ? (
            <div className="ws-cardio-free">
              {(() => {
                const done = cardio.find((c) => c.exerciseId === exerciseId)
                return (
                  <>
                    {done && <p className="empty-ok">Saved: {done.minutes ?? 0} min</p>}
                    <label>
                      Minutes
                      <input inputMode="decimal" value={freeMins} placeholder={done ? String(done.minutes ?? '') : 'for example 20'} onChange={(e) => setFreeMins(e.target.value)} />
                    </label>
                    <button
                      type="button"
                      className="primary"
                      onClick={async () => {
                        const m = Number(freeMins)
                        if (!Number.isFinite(m) || m <= 0 || m > 1000) return setCardioError('Minutes must be a number above 0 and at most 1000.')
                        setCardioError('')
                        if (done) await db.cardio.update(done.id, { minutes: m })
                        else await addCardio(db, profile.id, date, exerciseId, { minutes: m })
                        setFreeMins('')
                        await reload()
                      }}
                    >
                      {done ? 'Update minutes' : 'Save minutes'}
                    </button>
                    {cardioError && <p role="alert" className="error">{cardioError}</p>}
                    <p className="muted">Lifting weights with it, for example a kettlebell?</p>
                    <button type="button" onClick={() => setWeightedIds([...weightedIds, exerciseId])}>Add weights</button>
                  </>
                )
              })()}
            </div>
          ) : pending ? (
            <div>
              <p data-testid="pending">
                {`${nameOf(exerciseId)}, set ${shownSetNo}: ${kgToDisplay(pending.weightKg, unit)} ${unit} × ${pending.reps} reps`}
              </p>
              <button type="button" className="primary" onClick={confirmPending}>Confirm</button>
              <button type="button" onClick={editPending}>Edit</button>
              <button type="button" onClick={() => setPending(null)}>Cancel</button>
            </div>
          ) : (
            <div>
              {micAvailable && <button type="button" onClick={saySet}>Speak set</button>}
              <div>
                <label>
                  {`Weight (${unit})`}
                  <input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
                </label>
                <label>
                  Reps
                  <input inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value)} />
                </label>
                <button type="button" className="primary" onClick={addTyped}>Add set</button>
              </div>
              <div>
                <label>
                  <input type="checkbox" checked={warmup} onChange={(e) => setWarmup(e.target.checked)} /> Warm-up set
                </label>
                <label>
                  RPE (1-10, optional)
                  <input inputMode="numeric" value={rpe} onChange={(e) => setRpe(e.target.value)} />
                </label>
                <label>
                  Note (optional)
                  <input value={note} onChange={(e) => setNote(e.target.value)} />
                </label>
                {last && last.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const l = last[last.length - 1]
                      setWeight(String(kgToDisplay(l.weightKg, unit)))
                      setReps(String(l.reps))
                    }}
                  >
                    Same as last time
                  </button>
                )}
              </div>
              <PlateCalculator unit={unit} weightText={weight} />
              {error && <p role="alert" className="error">{error}</p>}
            </div>
          )}
        </div>
      )}

      {setsByExercise.map(([id, list]) => (
        <div key={id} className="card">
          <h3>{nameOf(id)}</h3>
          {list.map((s) =>
            edit?.id === s.id ? (
              <div key={s.id} data-testid={`set-row-${s.setNo}`}>
                <label>
                  {`Edit weight (${unit})`}
                  <input value={edit.weight} onChange={(e) => setEdit({ ...edit, weight: e.target.value })} />
                </label>
                <label>
                  Edit reps
                  <input value={edit.reps} onChange={(e) => setEdit({ ...edit, reps: e.target.value })} />
                </label>
                <button type="button" className="primary" onClick={saveEdit}>Save</button>
                <button type="button" onClick={() => { setEdit(null); setEditError('') }}>Cancel</button>
                {editError && <p role="alert" className="error">{editError}</p>}
              </div>
            ) : (
              <div key={s.id} data-testid={`set-row-${s.setNo}`} className="item-row">
                {`Set ${s.setNo}: ${kgToDisplay(s.weightKg, unit)} ${unit} × ${s.reps}`}
                {(s.warmup || s.rpe || s.note) && <span className="muted">{`${s.warmup ? ' · warm-up' : ''}${s.rpe ? ` · RPE ${s.rpe}` : ''}${s.note ? ` · ${s.note}` : ''}`}</span>}{' '}
                <button
                  type="button"
                  aria-label={`Edit set ${s.setNo} of ${nameOf(id)}`}
                  onClick={() => setEdit({ id: s.id, weight: String(kgToDisplay(s.weightKg, unit)), reps: String(s.reps) })}
                >
                  Edit
                </button>
                <button type="button" aria-label={`Delete set ${s.setNo} of ${nameOf(id)}`} onClick={() => removeSet(s.id)}>
                  Delete
                </button>
              </div>
            ),
          )}
        </div>
      ))}

      <div data-testid="rep-counter-slot">
        <RepCounterPanel onSaveSet={saveCountedSet} voiceName={profile.voiceName} voiceLang={profile.voiceLang} />
        {counterError && <p role="alert" className="error">{counterError}</p>}
      </div>

      {sets.length > 0 && (
        <div className="card">
          {saving ? (
            <div>
              <label className="wide">
                Routine name
                <input value={saveName} onChange={(e) => setSaveName(e.target.value)} />
              </label>
              <label className="wide">
                Day type
                <select value={saveType} onChange={(e) => setSaveType(e.target.value)}>
                  <option value="">Not set</option>
                  {DAY_TYPES.map((d) => (
                    <option key={d.id} value={d.id}>{d.label}</option>
                  ))}
                </select>
              </label>
              <button type="button" className="primary" onClick={saveAsRoutine} disabled={!saveName.trim()}>Save routine</button>
              <button type="button" onClick={() => setSaving(false)}>Cancel</button>
            </div>
          ) : (
            <button type="button" onClick={() => { setSaveName(`Workout ${date}`); setSaveType(''); setRoutineSaved(''); setSaving(true) }}>
              Save as routine
            </button>
          )}
          {routineSaved && <p className="muted">Saved as routine &quot;{routineSaved}&quot;. It is listed on this page and under More, then Routines.</p>}
        </div>
      )}

      <div className="card">
        <h2>Cardio</h2>
        {onOpenWalk && (
          <button type="button" onClick={onOpenWalk}>Walk or run</button>
        )}
        <label className="wide">
          Cardio exercise
          <select value={cardioId} onChange={(e) => setCardioId(e.target.value)}>
            <option value="">Choose…</option>
            {cardioExercises.map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
        </label>
        <div className="form-grid">
          {CARDIO_FIELDS.map((f) => (
            <label key={f.key}>
              {f.label}
              <input
                inputMode="decimal"
                value={cardioVals[f.key] ?? ''}
                onChange={(e) => setCardioVals({ ...cardioVals, [f.key]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <button type="button" className="primary" onClick={saveCardio}>Add cardio</button>
        {cardioError && <p role="alert" className="error">{cardioError}</p>}
        {cardio.map((c) => (
          <div key={c.id} data-testid={`cardio-row-${c.id}`} className="item-row">
            {`${nameOf(c.exerciseId)}: ${CARDIO_FIELDS.filter((f) => c[f.key] !== undefined)
              .map((f) => `${f.label.toLowerCase()} ${c[f.key]}`)
              .join(', ')}`}{' '}
            {(c.routeSegments?.length || c.route?.length) && (
              <button type="button" aria-label={`${routeOpen === c.id ? 'Hide' : 'View'} route for ${nameOf(c.exerciseId)}`} onClick={() => setRouteOpen(routeOpen === c.id ? null : c.id)}>
                {routeOpen === c.id ? 'Hide route' : 'View route'}
              </button>
            )}{' '}
            <button type="button" aria-label={`Delete cardio ${nameOf(c.exerciseId)}`} onClick={() => removeCardio(c.id)}>
              Delete
            </button>
            {routeOpen === c.id && <WalkMap segments={c.routeSegments ?? [c.route ?? []]} fit />}
          </div>
        ))}
      </div>
      </details>
      {!exerciseId && <PhotoSlice src={photos.bench} className="empty-photo" />}
      {voice.state && (
        <VoiceSheet
          {...(voiceKind === 'set' ? SET_HELP : EXERCISE_HELP)}
          state={voice.state}
          onTryAgain={voiceKind === 'set' ? saySet : sayExercise}
          onTypeInstead={voice.close}
        />
      )}
    </section>
  )
}
