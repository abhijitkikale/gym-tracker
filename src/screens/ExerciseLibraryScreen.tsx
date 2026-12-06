import { sentence } from '../lib/text'
import { useCallback, useEffect, useMemo, useState } from 'react'
import ExerciseDetail from '../components/ExerciseDetail'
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
  const [groupFilter, setGroupFilter] = useState<MuscleGroup | 'all'>('all')
  const [equipment, setEquipment] = useState('')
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
      group: groupFilter === 'all' ? undefined : groupFilter,
      equipment: equipment || undefined,
    }).map<Item>((e) => ({ key: e.libId, name: e.name, group: e.group, entry: e, row: byLib.get(e.libId) }))
    // Own exercises and starters that are not in the library.
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const others = rows
      .filter((r) => !r.libId)
      .filter((r) => (groupFilter === 'all' || r.group === groupFilter) && !equipment)
      .filter((r) => words.every((w) => r.name.toLowerCase().includes(w)))
      .map<Item>((r) => ({ key: r.id, name: r.name, group: r.group, row: r }))
    return [...others, ...fromLib]
  }, [rows, lib, q, groupFilter, equipment])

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
      <label>
        Search
        <input value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE) }} placeholder="Name or muscle" />
      </label>{' '}
      <label>
        Muscle group
        <select value={groupFilter} onChange={(e) => { setGroupFilter(e.target.value as MuscleGroup | 'all'); setShown(PAGE) }}>
          <option value="all">All</option>
          {MUSCLE_GROUPS.map((g) => (
            <option key={g} value={g}>
              {sentence(g)}
            </option>
          ))}
        </select>
      </label>{' '}
      <label>
        Equipment
        <select value={equipment} onChange={(e) => { setEquipment(e.target.value); setShown(PAGE) }}>
          <option value="">Any</option>
          {equipmentOptions.map((eq) => (
            <option key={eq} value={eq}>
              {sentence(eq)}
            </option>
          ))}
        </select>
      </label>
      <p className="muted">{items.length} exercises</p>
      <ul className="sheet-list">
        {items.slice(0, shown).map((it) => (
          <li key={it.key}>
            <button type="button" onClick={() => setOpen(it)}>
              {it.name} <span className="muted">{sentence(it.group)}</span>
            </button>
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
