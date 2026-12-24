import { useEffect, useState } from 'react'
import type { GymDb } from '../db/db'
import { ensureExerciseForLib } from '../db/exerciseRepo'
import { listRoutines, resolveRoutineItems, type ResolvedItem } from '../db/routineRepo'
import { advanceProgram } from '../db/programRepo'
import { finishSession, startSession } from '../db/sessionRepo'
import type { CardioEntry, Exercise, Profile, Routine, Session, SetEntry } from '../db/types'
import type { LibraryExercise } from '../data/libraryTypes'
import { isCardioLike, loadLibrary, searchLibrary } from '../lib/library'
import { parsePositive } from '../lib/validate'
import { progressionHint } from '../lib/plates'
import AddExercisePanel from './AddExercisePanel'
import ExerciseInfo from './ExerciseInfo'
import MissingExercise from './MissingExercise'
import { clearDraft, usePersisted } from '../lib/persist'
import { dayTypeGroups } from '../lib/dayTypes'
import ExerciseArt from './ExerciseArt'
import { NewMedals } from './Achievements'
import { libImageUrls } from '../lib/libImages'
import ExerciseLinks from './ExerciseLinks'
import { addCardio, addSet, deleteSet, lastTime } from '../db/workoutRepo'
import { newRecords, volumeKg, type NewRecord } from '../lib/summary'
import { displayToKg, kgToDisplay } from '../lib/units'

interface Props {
  db: GymDb
  profile: Profile
  routineId: string
  date: string
  /** The day's logged sets, kept current by the Gym screen. */
  sets: SetEntry[]
  /** The day's logged cardio, kept current by the Gym screen. */
  cardio?: CardioEntry[]
  /** Optional: select an exercise in the manual logger. */
  onSelectExercise?: (exerciseId: string) => void
  /** Called after a set was logged or removed, so the Gym screen reloads the day's sets. */
  onChanged?: () => void
  /** Switch to another routine (for example Pull instead of Push). */
  onChangeRoutine?: (routineId: string) => void
  onSession?: (sessionId: string) => void
  /** Called after exercise rows were created, so the Gym screen can refresh its list. */
  onExercisesChanged?: () => void
  /** Called after the workout was discarded, so the screen can leave it. */
  onDiscarded?: () => void
}

interface Summary {
  minutes: number
  setCount: number
  volume: number
  records: (NewRecord & { name: string })[]
}

/** Routine id of the made-up routine behind a free workout: no planned exercises, the person adds their own. */
export const FREE_ROUTINE = 'free'

const r1 = (n: number) => Math.round(n * 10) / 10

/** The routine's exercise list with progress, and the finish summary. */
export default function RoutinePanel({ db, profile, routineId, date, sets, cardio = [], onChanged, onChangeRoutine, onSession, onExercisesChanged, onDiscarded }: Props) {
  const [routine, setRoutine] = useState<Routine | null | undefined>(undefined)
  const [items, setItems] = useState<ResolvedItem[]>([])
  const [session, setSession] = useState<Session | null>(null)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [hints, setHints] = useState<Record<number, string>>({})
  const [last, setLast] = useState<Record<string, SetEntry[]>>({})
  // Everything typed is kept on the phone straight away, so a locked screen or a reload loses nothing.
  const dk = `ws.${routineId}.${date}`
  const [drafts, setDrafts] = usePersisted<Record<string, { w?: string; r?: string }>>(`${dk}.drafts`, {})
  const [delta, setDelta] = usePersisted<Record<string, number>>(`${dk}.delta`, {})
  const [skipped, setSkipped] = usePersisted<string[]>(`${dk}.skipped`, [])
  const [extra, setExtra] = usePersisted<ResolvedItem[]>(`${dk}.extra`, [])
  const [special, setSpecial] = usePersisted<Record<string, { w?: boolean; d?: boolean }>>(`${dk}.special`, {})
  const [all, setAll] = useState<Routine[]>([])
  const [lib, setLib] = useState<LibraryExercise[]>([])
  const [q, setQ] = useState('')
  const [error, setError] = useState('')
  const [mins, setMins] = usePersisted<Record<string, string>>(`${dk}.mins`, {})
  const [missing, setMissing] = useState(false)
  const [confirm, setConfirm] = useState<'finish' | 'discard' | null>(null)
  /** Exercises the person closed with "Finish exercise": they move below the unfinished ones. */
  const [finished, setFinished] = usePersisted<string[]>(`${dk}.finished`, [])
  /** Exercises start closed; tapping the name opens its sets. */
  const [opened, setOpened] = usePersisted<string[]>(`${dk}.opened`, [])
  /** Exercises trained before that are not in today's list, newest first. */
  const [before, setBefore] = useState<Exercise[]>([])
  /** Cardio exercises the person wants to log with weights (for example kettlebell work). */
  const [weighted, setWeighted] = usePersisted<string[]>(`${dk}.weighted`, [])
  const unit = profile.weightUnit

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const now = new Date().toISOString()
      const r = routineId === FREE_ROUTINE ? ({ id: FREE_ROUTINE, profileId: profile.id, name: 'Free workout', items: [], createdAt: now, updatedAt: now } as Routine) : ((await db.routines.get(routineId)) ?? null)
      if (cancelled) return
      setRoutine(r)
      if (!r) return
      const resolved = await resolveRoutineItems(db, r, await loadLibrary())
      const s = r.id === FREE_ROUTINE ? ({ id: '', profileId: profile.id, date, startedAt: now } as Session) : await startSession(db, profile.id, date, r.id, r.name)
      if (cancelled) return
      const found: Record<number, string> = {}
      for (const [i, it] of resolved.entries()) {
        if (!it.exercise) continue
        const h = progressionHint(await lastTime(db, profile.id, it.exercise.id, date), it.item, profile.weightUnit)
        if (h) found[i] = h
      }
      if (cancelled) return
      const lastMap: Record<string, SetEntry[]> = {}
      for (const it of resolved) {
        if (!it.exercise) continue
        const l = (await lastTime(db, profile.id, it.exercise.id, date))?.filter((x) => !x.warmup)
        if (l?.length) lastMap[it.exercise.id] = l
      }
      if (cancelled) return
      setLast(lastMap)
      setLib(await loadLibrary())
      setAll(await listRoutines(db, profile.id))
      setHints(found)
      // What was added to this routine the last few times comes back by itself; other past exercises are offered below.
      const past = await pastExercises(db, profile.id, date, r)
      if (cancelled) return
      const have = new Set(resolved.map((it) => it.exercise?.id))
      setItems([...resolved, ...past.again.filter((p) => !have.has(p.exercise!.id))])
      setBefore(past.offer)
      setSession(s)
      if (s.id) onSession?.(s.id)
      onExercisesChanged?.()
    })().catch(() => {})
    return () => {
      cancelled = true
    }
    // The callbacks are intentionally not dependencies: they only report results.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, profile.id, routineId, date])

  // Added exercises (also after a reload) need last time's weights too, not only the routine's own.
  const onScreen = [...extra, ...items].map((i) => i.exercise?.id).filter(Boolean).join(',')
  useEffect(() => {
    let cancelled = false
    for (const id of onScreen.split(',').filter(Boolean)) {
      if (last[id]) continue
      lastTime(db, profile.id, id, date)
        .then((rows) => {
          const l = rows?.filter((x) => !x.warmup)
          if (l?.length && !cancelled) setLast((m) => ({ ...m, [id]: l }))
        })
        .catch(() => {})
    }
    return () => {
      cancelled = true
    }
    // `last` is only read to skip what is already loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, profile.id, date, onScreen])

  if (routine === undefined) return null
  if (routine === null) return <p className="muted">That routine no longer exists. Pick an exercise below to log a workout.</p>

  const doneFor = (exerciseId?: string) => (exerciseId ? sets.filter((s) => s.exerciseId === exerciseId && !s.warmup).length : 0)
  const loggedFor = (exerciseId: string) => sets.filter((s) => s.exerciseId === exerciseId).sort((x, y) => x.setNo - y.setNo)
  const extraIds = new Set(extra.map((i) => i.exercise?.id))
  const allItems = [...extra, ...items.filter((i) => !i.exercise || !extraIds.has(i.exercise.id))]
  const hidden = (it: ResolvedItem) => !!it.exercise && skipped.includes(it.exercise.id) && loggedFor(it.exercise.id).length === 0

  /** Warm-up and drop set flags for an exercise: what the person chose today, else what the plan says. */
  const planOf = (it: ResolvedItem) => {
    const id = it.exercise?.id ?? ''
    const sp = special[id] ?? {}
    const wu = sp.w ?? !!it.item.warmup
    const dr = sp.d ?? !!it.item.drop
    const target = Math.max(1, it.item.sets + (id ? delta[id] ?? 0 : 0))
    const rows = Math.max(target + (wu ? 1 : 0) + (dr ? 1 : 0), id ? loggedFor(id).length : 0)
    const kindOf = (row: number): 'warmup' | 'drop' | 'work' => (wu && row === 0 ? 'warmup' : dr && row === rows - 1 && row > (wu ? 0 : -1) ? 'drop' : 'work')
    return { wu, dr, target, rows, kindOf }
  }
  const extrasOf = (it: ResolvedItem, row: number) => {
    const k = planOf(it).kindOf(row)
    return { ...(session?.id ? { sessionId: session.id } : {}), ...(k === 'warmup' ? { warmup: true } : {}), ...(k === 'drop' ? { note: 'drop set' } : {}) }
  }

  /** Weight and reps shown for a row: what was typed, else the same set last time, else blank weight and the low end of the rep range. */
  const shown = (it: ResolvedItem, row: number) => {
    const id = it.exercise?.id ?? ''
    const d = drafts[`${id}:${row}`] ?? {}
    const l = last[id]
    const today = id ? loggedFor(id) : []
    // Same set last time; with no history, repeat the set just logged today.
    // A warm-up row does not count, so working set 1 gets last time's set 1.
    const workRow = Math.max(0, row - (planOf(it).wu ? 1 : 0))
    const ref = l?.length ? l[Math.min(workRow, l.length - 1)] : today.length ? today[today.length - 1] : undefined
    return {
      w: d.w ?? (ref ? String(kgToDisplay(ref.weightKg, unit)) : ''),
      r: d.r ?? (ref ? String(ref.reps) : String(it.item.repsMin)),
    }
  }
  const draft = (id: string, row: number, patch: { w?: string; r?: string }) =>
    setDrafts((d) => ({ ...d, [`${id}:${row}`]: { ...d[`${id}:${row}`], ...patch } }))

  /** Logs the next unlogged row with the values shown. Returns false when the values are not valid. */
  const logNext = async (it: ResolvedItem): Promise<boolean> => {
    if (!it.exercise) return false
    const row = loggedFor(it.exercise.id).length
    const v = shown(it, row)
    const w = parsePositive(v.w, kgToDisplay(1000, unit))
    const r = parsePositive(v.r, 200)
    if (w === null) {
      setError(`${it.name}: enter a weight above 0 for set ${row + 1}.`)
      return false
    }
    if (r === null || !Number.isInteger(r)) {
      setError(`${it.name}: reps must be a whole number for set ${row + 1}.`)
      return false
    }
    setError('')
    await addSet(db, profile.id, date, it.exercise.id, displayToKg(w, unit), r, undefined, extrasOf(it, row))
    setDrafts((d) => {
      const { [`${it.exercise!.id}:${row}`]: _gone, ...rest } = d
      return rest
    })
    onChanged?.()
    return true
  }
  const saveCardio = async (it: ResolvedItem) => {
    if (!it.exercise) return
    const raw = mins[it.exercise.id] ?? String(it.item.repsMin)
    const m = parsePositive(raw, 1000)
    if (m === null) {
      setError(`${it.name}: enter the minutes (more than 0).`)
      return
    }
    setError('')
    // One entry per exercise per day: saving again replaces the minutes instead of adding a second entry.
    const existing = cardio.find((c) => c.exerciseId === it.exercise!.id)
    if (existing) await db.cardio.update(existing.id, { minutes: m })
    else await addCardio(db, profile.id, date, it.exercise.id, { minutes: m })
    setMins((x) => ({ ...x, [it.exercise!.id]: String(m) }))
    onChanged?.()
  }
  const addMissing = async (row: Exercise) => {
    setExtra((x) => (allItems.some((i) => i.exercise?.id === row.id) ? x : [{ item: { name: row.name, sets: 3, repsMin: 8, repsMax: 12 }, exercise: row, name: row.name }, ...x]))
    setMissing(false)
    setOpened((o) => [...o, row.id])
    setSkipped((sk) => sk.filter((x) => x !== row.id))
    onExercisesChanged?.()
  }
  const untick = async (setId: string) => {
    await deleteSet(db, setId)
    onChanged?.()
  }
  const restOfExercise = async (it: ResolvedItem, rows: number) => {
    // Each log re-reads nothing but the shown values, so log in order using a local counter.
    if (!it.exercise) return
    const id = it.exercise.id
    let row = loggedFor(id).length
    for (; row < rows; row++) {
      const v = shown(it, row)
      const w = parsePositive(v.w, kgToDisplay(1000, unit))
      const r = parsePositive(v.r, 200)
      if (w === null || r === null || !Number.isInteger(r)) {
        setError(`${it.name}: enter a weight and whole reps for set ${row + 1}.`)
        break
      }
      setError('')
      await addSet(db, profile.id, date, id, displayToKg(w, unit), r, undefined, extrasOf(it, row))
    }
    onChanged?.()
  }
  const addExtra = async (e: LibraryExercise) => {
    const row = await ensureExerciseForLib(db, e)
    const l = (await lastTime(db, profile.id, row.id, date))?.filter((x) => !x.warmup)
    if (l?.length) setLast((m) => ({ ...m, [row.id]: l }))
    setExtra((x) => (allItems.some((i) => i.exercise?.id === row.id) ? x : [{ item: { libId: e.libId, name: e.name, sets: isCardioLike(e) ? 1 : 3, repsMin: isCardioLike(e) ? 20 : 8, repsMax: isCardioLike(e) ? 20 : 12 }, exercise: row, name: row.name }, ...x]))
    setSkipped((sk) => sk.filter((x) => x !== row.id))
    setOpened((o) => [...o, row.id])
    setQ('')
    onExercisesChanged?.()
  }

  /** Throws away what was logged today for this workout's exercises, and the open session. */
  const discard = async () => {
    const ids = new Set(allItems.map((i) => i.exercise?.id).filter((x): x is string => !!x))
    for (const st of sets) if (ids.has(st.exerciseId)) await db.sets.delete(st.id)
    for (const c of cardio) if (ids.has(c.exerciseId)) await db.cardio.delete(c.id)
    if (session?.id) await db.sessions.delete(session.id)
    for (const k of ['drafts', 'delta', 'skipped', 'extra', 'special', 'mins', 'weighted', 'finished', 'opened']) clearDraft(`${dk}.${k}`)
    setConfirm(null)
    setExtra([])
    setSkipped([])
    setDrafts({})
    setWeighted([])
    setFinished([])
    onChanged?.()
    onDiscarded?.()
  }

  const finish = async () => {
    if (!session) return
    const real = session.id ? session : await startSession(db, profile.id, date, undefined, 'Free workout')
    await finishSession(db, real.id)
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
        <NewMedals db={db} profile={profile} />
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

  const toggle = (key: string) => setOpened((o) => (o.includes(key) ? o.filter((x) => x !== key) : [...o, key]))
  const listed = new Set(allItems.map((i) => i.exercise?.id))
  const offer = before.filter((e) => !listed.has(e.id))
  const results = q.trim() ? searchLibrary(lib, q).slice(0, 6) : []
  const isFinished = (it: ResolvedItem) => !!it.exercise && finished.includes(it.exercise.id)
  // Unfinished exercises stay on top; finished ones move below, both in their own order.
  const ordered = [...allItems.filter((it) => !isFinished(it)), ...allItems.filter(isFinished)]
  return (
    <section className="card workout-sheet" aria-label="Routine">
      <h2>{routine.name}</h2>
      {onChangeRoutine && all.length > 1 && (
        <label className="wide">
          Today I am doing
          <select value={routineId} onChange={(e) => onChangeRoutine(e.target.value)}>
            {all.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="muted hint">Weights and reps are filled in from last time. Change a number if today was different, then tick the set.</p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <AddExercisePanel db={db} lib={lib} onAdd={(e) => void addExtra(e)} onCreated={(row) => void addMissing(row)} />
      {ordered.map((it) => {
        const id = it.exercise?.id
        const i = allItems.indexOf(it)
        if (id && isFinished(it)) {
          const c = cardio.find((x) => x.exerciseId === id)
          const n = loggedFor(id).length
          return (
            <div key={`${it.name}-${i}`} className="ws-item ws-finished" role="group" aria-label={it.name}>
              <span>
                <strong>✓ {it.name}</strong> <span className="muted">{c && n === 0 ? `${c.minutes ?? 0} min` : `${n} ${n === 1 ? 'set' : 'sets'}`} done</span>
              </span>
              <button type="button" aria-label={`Reopen ${it.name}`} onClick={() => setFinished((f) => f.filter((x) => x !== id))}>
                Reopen
              </button>
            </div>
          )
        }
        if (hidden(it)) {
          return (
            <div key={`${it.name}-${i}`} className="ws-item ws-skipped">
              <strong>{it.name}</strong> <span className="muted">Removed from today</span>{' '}
              <button type="button" aria-label={`Undo remove ${it.name}`}onClick={() => setSkipped((sk) => sk.filter((x) => x !== id))}>
                Undo
              </button>
            </div>
          )
        }
        if (id && it.exercise?.group === 'cardio' && !weighted.includes(id)) {
          const doneC = cardio.filter((c) => c.exerciseId === id)
          return (
            <div key={`${it.name}-${i}`} className={`ws-item${opened.includes(id) ? '' : ' closed'}`} role="group" aria-label={it.name}>
              <button type="button" className="ws-head" aria-expanded={opened.includes(id)} onClick={() => toggle(id)}>
                <ExerciseArt name={it.name} still size={44} />
                <strong>{it.name}</strong> <span className="muted">{doneC.length ? `${doneC[0].minutes ?? 0} min done` : `${it.item.repsMin} min planned`}</span>
              </button>
              {doneC.slice(0, 1).map((c) => (
                <p key={c.id} className="empty-ok">Saved: {c.minutes ?? 0} min</p>
              ))}
              <div className="ws-row ws-cardio">
                <input
                  inputMode="numeric"
                  aria-label={`Minutes for ${it.name}`}
                  value={mins[id] ?? String(it.item.repsMin)}
                  onChange={(e) => setMins((m) => ({ ...m, [id]: e.target.value }))}
                />
                <button type="button" className="ws-save" aria-label={`Save ${it.name}`} onClick={() => void saveCardio(it)}>
                  {doneC.length > 0 ? 'Update' : 'Save'}
                </button>
              </div>
              <div className="ws-actions">
                <span className="muted">Lifting weights with it, for example a kettlebell?</span>
                <button type="button" aria-label={`Add weights to ${it.name}`} onClick={() => setWeighted((w) => [...w, id])}>
                  Add weights
                </button>
              </div>
              <ExerciseHelp name={it.name} libId={it.exercise?.libId ?? it.item.libId} group={it.exercise?.group} videoUrl={it.exercise?.videoUrl} db={db} />
              {doneC.length > 0 && (
                <button type="button" className="ws-finish" aria-label={`Finish ${it.name}`} onClick={() => setFinished((f) => [...f, id])}>
                  Finish exercise
                </button>
              )}
              {doneC.length === 0 && (
                <div className="ws-actions">
                  <button type="button" className="ws-remove" aria-label={`Remove ${it.name} from today`} onClick={() => setSkipped((sk) => [...sk, id])}>
                    Remove exercise
                  </button>
                </div>
              )}
            </div>
          )
        }
        const logged = id ? loggedFor(id) : []
        const { wu, dr, target, rows, kindOf } = planOf(it)
        return (
          <div key={`${it.name}-${i}`} className={`ws-item${opened.includes(id ?? it.name) ? '' : ' closed'}`} role="group" aria-label={it.name}>
            <button type="button" className="ws-head" aria-expanded={opened.includes(id ?? it.name)} onClick={() => toggle(id ?? it.name)}>
              <ExerciseArt name={it.name} still size={44} />
              <strong>{it.name}</strong>{' '}
              <span className="muted">
                {doneFor(id)} of {target + (dr ? 1 : 0)} sets · {it.item.repsMin === it.item.repsMax ? it.item.repsMin : `${it.item.repsMin}-${it.item.repsMax}`} reps
              </span>
            </button>
            {opened.includes(id ?? it.name) && (
              <div className="ex-stage">
                <ExerciseArt name={it.name} />
              </div>
            )}
            <ExerciseHelp name={it.name} libId={it.exercise?.libId ?? it.item.libId} group={it.exercise?.group} videoUrl={it.exercise?.videoUrl} db={db} />
            {id && weighted.includes(id) && (
              <button type="button" onClick={() => setWeighted((w) => w.filter((x) => x !== id))}>
                Minutes only
              </button>
            )}
            {hints[items.indexOf(it)] && <p className="muted hint">{hints[items.indexOf(it)]}</p>}
            {!id ? (
              <p className="muted hint">This exercise could not be loaded. Log it with the exercise picker below.</p>
            ) : (
              <>
                {(wu || dr) && <p className="muted hint">{[wu && 'W = warm-up set', dr && 'D = drop set'].filter(Boolean).join(' · ')}</p>}
                <div className="ws-row ws-headrow" aria-hidden="true">
                  <span>Set</span>
                  <span>Weight ({unit})</span>
                  <span>Reps</span>
                  <span>Tick</span>
                  <span>Save</span>
                </div>
                {Array.from({ length: rows }, (_, row) => {
                  const done = logged[row]
                  const v = done ? { w: String(kgToDisplay(done.weightKg, unit)), r: String(done.reps) } : shown(it, row)
                  const isNext = row === logged.length
                  const kind = done ? (done.warmup ? 'warmup' : done.note === 'drop set' ? 'drop' : 'work') : kindOf(row)
                  const label = kind === 'warmup' ? 'W' : kind === 'drop' ? 'D' : String(row + 1 - (wu ? 1 : 0))
                  return (
                    <div key={row} className={`ws-row${done ? ' done' : ''}`}>
                      <span className={`ws-no${kind === 'work' ? '' : ` ws-kind ws-kind-${kind}`}`} title={kind === 'warmup' ? 'Warm-up set' : kind === 'drop' ? 'Drop set' : undefined}>{label}</span>
                      <input
                        inputMode="decimal"
                        aria-label={`Weight (${unit}) for ${it.name} set ${row + 1}`}
                        value={v.w}
                        readOnly={!!done}
                        onChange={(e) => draft(id, row, { w: e.target.value })}
                      />
                      <input
                        inputMode="numeric"
                        aria-label={`Reps for ${it.name} set ${row + 1}`}
                        value={v.r}
                        readOnly={!!done}
                        onChange={(e) => draft(id, row, { r: e.target.value })}
                      />
                      <input
                        type="checkbox"
                        className="ws-tick"
                        aria-label={`Done: ${it.name} set ${row + 1}`}
                        checked={!!done}
                        disabled={!done && !isNext}
                        onChange={() => (done ? void untick(done.id) : void logNext(it))}
                      />
                      <button
                        type="button"
                        className={`ws-save${done ? ' saved' : ''}`}
                        aria-label={done ? `Undo save ${it.name} set ${row + 1}` : `Save ${it.name} set ${row + 1}`}
                        disabled={!done && !isNext}
                        onClick={() => (done ? void untick(done.id) : void logNext(it))}
                      >
                        {done ? 'Saved' : 'Save'}
                      </button>
                    </div>
                  )
                })}
                <div className="ws-actions">
                  {logged.length < rows && (
                    <button type="button" aria-label={`All remaining sets as shown for ${it.name}`} onClick={() => void restOfExercise(it, rows)}>
                      Tick all as shown
                    </button>
                  )}
                  <button type="button" aria-label={`Add a set to ${it.name}`} onClick={() => setDelta((d) => ({ ...d, [id]: (d[id] ?? 0) + 1 }))}>
                    + Set
                  </button>
                  {rows > Math.max(1, logged.length) && (
                    <button type="button" aria-label={`Remove a set from ${it.name}`} onClick={() => setDelta((d) => ({ ...d, [id]: (d[id] ?? 0) - 1 }))}>
                      - Set
                    </button>
                  )}
                  {logged.length === 0 && (
                    <button type="button" aria-label={`${wu ? 'Remove' : 'Add'} warm-up set for ${it.name}`} onClick={() => setSpecial((m) => ({ ...m, [id]: { ...m[id], w: !wu } }))}>
                      {wu ? '- Warm-up' : '+ Warm-up'}
                    </button>
                  )}
                  {(!dr || logged.length < rows) && (
                    <button type="button" aria-label={`${dr ? 'Remove' : 'Add'} drop set for ${it.name}`} onClick={() => setSpecial((m) => ({ ...m, [id]: { ...m[id], d: !dr } }))}>
                      {dr ? '- Drop set' : '+ Drop set'}
                    </button>
                  )}
                  {logged.length === 0 && (
                    <button type="button" className="ws-remove" aria-label={`Remove ${it.name} from today`} onClick={() => setSkipped((sk) => [...sk, id])}>
                      Remove exercise
                    </button>
                  )}
                </div>
                {logged.length > 0 && (
                  <button type="button" className="ws-finish" aria-label={`Finish ${it.name}`} onClick={() => setFinished((f) => [...f, id])}>
                    Finish exercise
                  </button>
                )}
              </>
            )}
          </div>
        )
      })}
      {offer.length > 0 && (
        <details className="done-before" open>
          <summary>Done before ({offer.length}) · tap to add</summary>
          <div className="done-before-list">
            {offer.slice(0, 30).map((e) => (
              <button key={e.id} type="button" aria-label={`Add ${e.name} again`} onClick={() => void addMissing(e)}>
                + {e.name}
              </button>
            ))}
          </div>
        </details>
      )}
      {(() => {
        const live = allItems.filter((it) => it.exercise && !hidden(it))
        const done =
          live.length > 0 &&
          live.every((it) => {
            const xid = it.exercise!.id
            if (it.exercise!.group === 'cardio' && !weighted.includes(xid)) return cardio.some((c) => c.exerciseId === xid)
            return doneFor(xid) >= planOf(it).target
          })
        return done ? <p className="empty empty-ok">All exercises are done. Tap Finish workout to close the day.</p> : null
      })()}
      {confirm === 'finish' ? (
        <div className="confirm-box" role="alertdialog" aria-label="Finish workout?">
          <p>
            <strong>Finish today&apos;s workout?</strong> You will see your summary and cannot add sets to it afterwards.
          </p>
          <button type="button" className="primary" onClick={() => { setConfirm(null); void finish() }}>
            Yes, finish
          </button>
          <button type="button" onClick={() => setConfirm(null)}>
            Keep going
          </button>
        </div>
      ) : confirm === 'discard' ? (
        <div className="confirm-box" role="alertdialog" aria-label="Discard workout?">
          <p>
            <strong>Discard this workout?</strong> Everything you logged in it today will be deleted. This cannot be undone.
          </p>
          <button type="button" className="danger" onClick={() => void discard()}>
            Yes, discard
          </button>
          <button type="button" className="primary" onClick={() => setConfirm(null)}>
            Keep it
          </button>
        </div>
      ) : (
        <>
          <button type="button" className="primary" onClick={() => setConfirm('finish')}>
            Finish workout
          </button>
          <p className="discard-row">
            <button type="button" className="text-link discard-btn" onClick={() => setConfirm('discard')}>
              Discard workout
            </button>
          </p>
        </>
      )}
    </section>
  )
}

/**
 * Past training for this workout. `again`: what was done in the last sessions of this same routine, ready to add to the
 * list. `offer`: everything else trained before that fits the day type (all of it for a free or mixed day), newest first.
 */
async function pastExercises(db: GymDb, profileId: string, date: string, r: Routine): Promise<{ again: ResolvedItem[]; offer: Exercise[] }> {
  const [sets, cardio, sessions] = await Promise.all([
    db.sets.where('profileId').equals(profileId).filter((s) => s.date < date).toArray(),
    db.cardio.where('profileId').equals(profileId).filter((c) => c.date < date).toArray(),
    db.sessions.where('profileId').equals(profileId).filter((s) => s.date < date && s.routineId === r.id).toArray(),
  ])
  const lastDates = [...new Set(sessions.map((s) => s.date))].sort().reverse().slice(0, 4)
  const mine = new Set(sessions.filter((s) => lastDates.includes(s.date)).map((s) => s.id))
  const newest = [...sets, ...cardio].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  const ids = [...new Set(newest.map((x) => x.exerciseId))]
  const rows = (await db.exercises.bulkGet(ids)).filter((e): e is Exercise => !!e)
  const againIds = new Set([...sets.filter((s) => s.sessionId && mine.has(s.sessionId)), ...cardio.filter((c) => lastDates.includes(c.date))].map((x) => x.exerciseId))
  const again = rows
    .filter((e) => againIds.has(e.id))
    .map((e) => {
      const own = sets.filter((s) => s.exerciseId === e.id && !s.warmup)
      const latest = own.reduce((m, s) => (s.date > m ? s.date : m), '')
      const count = own.filter((s) => s.date === latest).length
      const minutes = cardio.find((c) => c.exerciseId === e.id)?.minutes
      const cardioLike = e.group === 'cardio'
      return { item: { name: e.name, sets: cardioLike ? 1 : count || 3, repsMin: cardioLike ? minutes ?? 20 : 8, repsMax: cardioLike ? minutes ?? 20 : 12 }, exercise: e, name: e.name }
    })
  const groups = dayTypeGroups(r.dayType)
  const offer = rows.filter((e) => !againIds.has(e.id) && (!groups.length || groups.includes(e.group)))
  return { again, offer }
}

/** Pictures and video links for one exercise, folded away until opened. */
function ExerciseHelp({ name, libId, group, videoUrl, db }: { name: string; libId?: string; group?: string; videoUrl?: string; db: GymDb }) {
  const pics = libImageUrls(libId)
  return (
    <details className="ex-help">
      <summary>Photos and video</summary>
      {pics.length > 0 && (
        <div className="lib-thumbs">
          {pics.map((u, i) => (
            <img key={u} src={u} alt={`${name} ${i === 0 ? 'start' : 'end'} position`} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
          ))}
        </div>
      )}
      <ExerciseLinks name={name} group={group} videoUrl={videoUrl} db={db} libId={libId} />
      {pics.length > 0 && <p className="credit">Pictures: free-exercise-db (public domain).</p>}
    </details>
  )
}
