import { useMemo, useState } from 'react'
import { STARTER_LIB_MAP } from '../data/starterLibMap'
import type { LibraryExercise } from '../data/libraryTypes'
import type { GymDb } from '../db/db'
import type { Exercise } from '../db/types'
import { DAY_TYPES, dayTypeGroups } from '../lib/dayTypes'
import { isCardioLike, searchLibrary } from '../lib/library'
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
  const [browse, setBrowse] = useState('')
  const [more, setMore] = useState(PAGE)
  const [missing, setMissing] = useState(false)
  const common = useMemo(() => new Set(Object.values(STARTER_LIB_MAP)), [])

  const typed = q.trim() ? searchLibrary(lib, q).slice(0, 8) : []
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
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Start typing, for example bench" autoComplete="off" aria-autocomplete="list" />
      </label>
      {typed.length > 0 && rows(typed, ' suggest-list')}
      {q.trim() && typed.length === 0 && <p className="muted hint">No match for that name.</p>}
      <label className="wide">
        Or browse by
        <select
          value={browse}
          onChange={(e) => {
            setBrowse(e.target.value)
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
      <details>
        <summary>Pick from a body picture</summary>
        <BodyMap
          selected={browse.startsWith('m:') ? browse.slice(2) : ''}
          onPick={(m) => {
            setBrowse(`m:${m}`)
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
