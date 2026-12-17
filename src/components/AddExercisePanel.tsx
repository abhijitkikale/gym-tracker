import { useEffect, useMemo, useState } from 'react'
import { STARTER_LIB_MAP } from '../data/starterLibMap'
import type { LibraryExercise } from '../data/libraryTypes'
import type { GymDb } from '../db/db'
import type { Exercise } from '../db/types'
import { DAY_TYPES, dayTypeGroups } from '../lib/dayTypes'
import { isCardioLike, matchScore, searchLibrary } from '../lib/library'
import { muscleLabel } from '../lib/muscles'
import BodyMap, { MUSCLE_KEYS } from './BodyMap'
import ExerciseInfo from './ExerciseInfo'
import MissingExercise from './MissingExercise'

interface Props {
  db: GymDb
  lib: LibraryExercise[]
  onAdd: (e: LibraryExercise) => void
  onCreated: (row: Exercise) => void
}

const BROWSE_DAYS = DAY_TYPES.filter((d) => ['push', 'pull', 'legs', 'upper', 'lower', 'full', 'cardio'].includes(d.id))
const PAGE = 12

/** One search box that suggests as you type. Every other way to find an exercise sits in one dropdown underneath. */
export default function AddExercisePanel({ db, lib, onAdd, onCreated }: Props) {
  const [q, setQ] = useState('')
  /** Only one way of finding is active at a time: typing, the dropdown, or the body picture. The others reset. */
  const [selVal, setSelVal] = useState('')
  const [bodyMuscle, setBodyMuscle] = useState('')
  const [bodyOpen, setBodyOpen] = useState(false)
  const browse = selVal || (bodyMuscle ? `m:${bodyMuscle}` : '')
  const [more, setMore] = useState(PAGE)
  const [missing, setMissing] = useState(false)
  const [ownRows, setOwnRows] = useState<Exercise[]>([])
  useEffect(() => {
    let on = true
    db.exercises.filter((x) => !x.libId).toArray().then((r) => on && setOwnRows(r)).catch(() => {})
    return () => {
      on = false
    }
  }, [db, missing])
  const common = useMemo(() => new Set(Object.values(STARTER_LIB_MAP)), [])

  const typed = q.trim() ? searchLibrary(lib, q).slice(0, 8) : []
  const ownTyped = q.trim() ? ownRows.filter((x) => matchScore(x.name, q) > 0).slice(0, 5) : []
  const browsed = useMemo(() => {
    if (!browse) return []
    if (browse === 'day:cardio') return lib.filter(isCardioLike).sort((a, b) => a.name.localeCompare(b.name))
    if (browse.startsWith('day:')) {
      const groups = dayTypeGroups(browse.slice(4))
      const pool = lib.filter((e) => e.group !== 'cardio' && (groups.length === 0 || groups.includes(e.group)))
      return pool.sort((a, b) => Number(common.has(b.libId)) - Number(common.has(a.libId)) || a.name.length - b.name.length)
    }
    return searchLibrary(lib, '', { muscle: browse.slice(2) })
  }, [browse, lib, common])

  const add = (e: LibraryExercise) => {
    onAdd(e)
    setQ('')
    setSelVal('')
    setBodyMuscle('')
    setBodyOpen(false)
  }
  const rows = (list: LibraryExercise[], cls = '') => (
    <ul className={`sheet-list${cls}`}>
      {list.map((e) => (
        <li key={e.libId} className="pick-row">
          <button type="button" className="lib-row" aria-label={`Add ${e.name} to today`} onClick={() => add(e)}>
            <span>{e.name}</span>
          </button>
          <ExerciseInfo e={e} db={db} />
        </li>
      ))}
    </ul>
  )

  return (
    <div className="add-exercise">
      <label className="find-box">
        <strong>Find an exercise</strong>
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            if (e.target.value) {
              setSelVal('')
              setBodyMuscle('')
              setBodyOpen(false)
            }
          }}
          placeholder="Start typing, for example bench" autoComplete="off" aria-autocomplete="list" />
      </label>
      {ownTyped.length > 0 && (
        <ul className="sheet-list suggest-list" aria-label="My own exercises">
          {ownTyped.map((x) => (
            <li key={x.id} className="pick-row">
              <button type="button" className="lib-row" aria-label={`Add ${x.name} to today`} onClick={() => { onCreated(x); setQ('') }}>
                <span>{x.name}</span>
                <span className="add-mark" aria-hidden="true">My exercise</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {typed.length > 0 && rows(typed, ' suggest-list')}
      {q.trim() && typed.length === 0 && ownTyped.length === 0 && <p className="muted hint">No match for that name.</p>}
      <p className="or-sep" aria-hidden="true">OR</p>
      <label className="wide">
        Browse by
        <select
          value={selVal}
          onChange={(e) => {
            setSelVal(e.target.value)
            setBodyMuscle('')
            setBodyOpen(false)
            setQ('')
            setMore(PAGE)
          }}
        >
          <option value="">Choose a type of day or a muscle…</option>
          <optgroup label="Type of day">
            {BROWSE_DAYS.map((d) => (
              <option key={d.id} value={`day:${d.id}`}>
                {d.id === 'cardio' ? 'Cardio and heart-rate' : d.label}
              </option>
            ))}
          </optgroup>
          <optgroup label="Muscle">
            {MUSCLE_KEYS.map((m) => (
              <option key={m} value={`m:${m}`}>
                {muscleLabel(m)}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      <p className="or-sep" aria-hidden="true">OR</p>
      <details
        open={bodyOpen}
        onToggle={(e) => {
          const open = (e.currentTarget as HTMLDetailsElement).open
          setBodyOpen(open)
          if (open) {
            setSelVal('')
            setQ('')
          }
        }}
      >
        <summary>Pick from a body picture</summary>
        <BodyMap
          selected={bodyMuscle}
          onPick={(m) => {
            setBodyMuscle(m)
            setSelVal('')
            setQ('')
            setMore(PAGE)
          }}
        />
      </details>
      {browsed.length > 0 && rows(browsed.slice(0, more))}
      {browsed.length > more && (
        <button type="button" onClick={() => setMore((n) => n + PAGE)}>
          Show more
        </button>
      )}
      <button type="button" className="link-btn" onClick={() => setMissing((v) => !v)}>
        Can&apos;t find it? Add your own exercise
      </button>
      {missing && (
        <MissingExercise
          db={db}
          lib={lib}
          initialName={q}
          onUseLibrary={(e) => {
            add(e)
            setMissing(false)
          }}
          onCreated={(row) => {
            onCreated(row)
            setMissing(false)
            setQ('')
          }}
        />
      )}
    </div>
  )
}
