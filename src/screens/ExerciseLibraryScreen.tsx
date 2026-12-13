import { sentence } from '../lib/text'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import BodyMap, { MUSCLE_GROUP, MUSCLE_KEYS } from '../components/BodyMap'
import SimilarHint from '../components/SimilarHint'
import ExerciseInfo from '../components/ExerciseInfo'
import ExerciseDetail from '../components/ExerciseDetail'
import { libImageUrls } from '../lib/libImages'
import { muscleLabel, PAIRED_MUSCLE } from '../lib/muscles'
import type { LibraryExercise } from '../data/libraryTypes'
import type { GymDb } from '../db/db'
import { addCustomExercise, listExercises } from '../db/exerciseRepo'
import { MUSCLE_GROUPS, type Exercise, type MuscleGroup, type Profile } from '../db/types'
import { loadLibrary, searchLibrary } from '../lib/library'

const PAGE = 60

type Item = { key: string; name: string; group: MuscleGroup; entry?: LibraryExercise; row?: Exercise }

export default function ExerciseLibraryScreen({
  db,
  profile,
  onBack,
  onUse,
}: {
  db: GymDb
  profile: Profile
  onBack: () => void
  /** Opens the Gym screen with this exercise row selected. */
  onUse?: (exerciseId: string) => void
}) {
  const [rows, setRows] = useState<Exercise[]>([])
  const [lib, setLib] = useState<LibraryExercise[]>([])
  const [q, setQ] = useState('')
  const [equipment, setEquipment] = useState('')
  /** One body-part filter, set by the body map or the dropdown (same list). '' is all, 'cardio' is cardio. */
  const [muscle, setMuscle] = useState('')
  const listRef = useRef<HTMLUListElement>(null)
  const pick = (m: string) => {
    setMuscle(m)
    setShown(PAGE)
    setTimeout(() => listRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }), 0)
  }
  const [shown, setShown] = useState(PAGE)
  const [open, setOpen] = useState<Item | null>(null)
  const [name, setName] = useState('')
  const [group, setGroup] = useState<MuscleGroup>('chest')
  const [error, setError] = useState('')

  const reload = useCallback(async () => setRows(await listExercises(db)), [db])
  useEffect(() => {
    let cancelled = false
    listExercises(db)
      .then((r) => {
        if (!cancelled) setRows(r)
      })
      .catch(() => {})
    loadLibrary().then((l) => {
      if (!cancelled) setLib(l)
    })
    return () => {
      cancelled = true
    }
  }, [db])

  const equipmentOptions = useMemo(() => [...new Set(lib.map((e) => e.equipment))].sort(), [lib])

  const items = useMemo<Item[]>(() => {
    const byLib = new Map(rows.filter((r) => r.libId).map((r) => [r.libId!, r]))
    const fromLib = searchLibrary(lib, q, {
      group: muscle === 'cardio' ? 'cardio' : undefined,
      equipment: equipment || undefined,
      muscle: muscle && muscle !== 'cardio' ? muscle : undefined,
    }).map<Item>((e) => ({ key: e.libId, name: e.name, group: e.group, entry: e, row: byLib.get(e.libId) }))
    // Own exercises and starters that are not in the library.
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const others = rows
      .filter((r) => !r.libId)
      .filter((r) => (!muscle || r.group === (muscle === 'cardio' ? 'cardio' : MUSCLE_GROUP[muscle])) && !equipment)
      .filter((r) => words.every((w) => r.name.toLowerCase().includes(w)))
      .map<Item>((r) => ({ key: r.id, name: r.name, group: r.group, row: r }))
    return [...others, ...fromLib]
  }, [rows, lib, q, equipment, muscle])

  const add = async () => {
    setError('')
    if (!name.trim()) return setError('Enter an exercise name.')
    try {
      await addCustomExercise(db, name, group, lib)
      setName('')
      await reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add the exercise.')
    }
  }

  if (open) {
    const row = open.row ?? rows.find((r) => r.libId && r.libId === open.entry?.libId)
    return <ExerciseDetail db={db} profile={profile} entry={open.entry} row={row} onBack={() => setOpen(null)} onUse={onUse} />
  }

  return (
    <section className="gym">
      <button type="button" onClick={onBack}>
        Back
      </button>
      <h1>Exercise library</h1>
      <p className="muted">Tap a muscle to see its exercises.{muscle ? ` Showing: ${muscle === 'cardio' ? 'Cardio' : muscleLabel(muscle)}.` : ''}</p>
      <BodyMap selected={muscle} onPick={pick} />
      <div className="chip-row" role="group" aria-label="Equipment">
        {equipmentOptions.map((eq) => (
          <button key={eq} type="button" aria-pressed={equipment === eq} onClick={() => { setEquipment(equipment === eq ? '' : eq); setShown(PAGE) }}>
            {sentence(eq)}
          </button>
        ))}
      </div>
      <label>
        Search
        <input value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE) }} placeholder="Name or muscle" />
      </label>{' '}
      <label>
        Body part
        <select value={muscle} onChange={(e) => pick(e.target.value)}>
          <option value="">All</option>
          {MUSCLE_KEYS.map((m) => (
            <option key={m} value={m}>
              {muscleLabel(m)}
            </option>
          ))}
          <option value="cardio">Cardio</option>
        </select>
      </label>{' '}
      <p className="muted">{items.length} exercises</p>
      {PAIRED_MUSCLE[muscle] && (
        <p className="muted">
          Usually trained with {muscleLabel(PAIRED_MUSCLE[muscle]).toLowerCase()}.{' '}
          <button type="button" className="link-btn" onClick={() => pick(PAIRED_MUSCLE[muscle])}>
            Show {muscleLabel(PAIRED_MUSCLE[muscle]).toLowerCase()}
          </button>
        </p>
      )}
      <ul className="sheet-list" ref={listRef}>
        {items.slice(0, shown).map((it) => (
          <li key={it.key} className="pick-row">
            <button type="button" className="lib-row" onClick={() => setOpen(it)}>
              {libImageUrls(it.entry?.libId)[0] && <img src={libImageUrls(it.entry?.libId)[0]} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />}
              <span>
                {it.name} <span className="muted">{sentence(it.group)}</span>
              </span>
            </button>
            <ExerciseInfo e={it.entry} name={it.name} db={db} />
          </li>
        ))}
      </ul>
      {items.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + PAGE)}>
          Show more
        </button>
      )}
      <h2>Add custom exercise</h2>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <label>
        Exercise name
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>{' '}
      <SimilarHint name={name} lib={lib} onUse={(e) => { setQ(e.name); setName('') }} />
      <label>
        Group
        <select value={group} onChange={(e) => setGroup(e.target.value as MuscleGroup)}>
          {MUSCLE_GROUPS.map((g) => (
            <option key={g} value={g}>
              {sentence(g)}
            </option>
          ))}
        </select>
      </label>{' '}
      <button type="button" onClick={add}>
        Add exercise
      </button>
    </section>
  )
}
