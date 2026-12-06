import { useState } from 'react'
import type { LibraryExercise } from '../data/libraryTypes'
import type { GymDb } from '../db/db'
import type { RoutineItem } from '../db/types'
import { dayTypeGroups } from '../lib/dayTypes'
import { searchLibrary } from '../lib/library'
import MissingExercise from './MissingExercise'

const clampInt = (v: string, min: number, max: number, fallback: number): number => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) && v.trim() !== '' ? Math.min(max, Math.max(min, n)) : fallback
}
const isCardio = (it: RoutineItem) => !!it.libId?.startsWith('lib:cardio-')

/** Exercise list for one day: sets, min and max reps, order, search, and adding a missing exercise. */
export default function RoutineItemsEditor({ db, items, onChange, dayType, lib }: { db: GymDb; items: RoutineItem[]; onChange: (items: RoutineItem[]) => void; dayType?: string; lib: LibraryExercise[] }) {
  const [q, setQ] = useState('')
  const [missing, setMissing] = useState(false)
  const groups = dayTypeGroups(dayType)
  const pool = groups.length ? lib.filter((e) => groups.includes(e.group)) : lib
  const results = q.trim() ? searchLibrary(pool, q).slice(0, 8) : groups.length ? pool.slice(0, 8) : []
  const patch = (i: number, p: Partial<RoutineItem>) => onChange(items.map((it, k) => (k === i ? { ...it, ...p } : it)))
  const move = (i: number, d: -1 | 1) => {
    if (i + d < 0 || i + d >= items.length) return
    const next = [...items]
    ;[next[i], next[j(i, d)]] = [next[j(i, d)], next[i]]
    onChange(next)
  }
  const j = (i: number, d: number) => i + d
  const add = (e: LibraryExercise) => {
    onChange([...items, e.group === 'cardio' ? { libId: e.libId, name: e.name, sets: 1, repsMin: 20, repsMax: 30 } : { libId: e.libId, name: e.name, sets: 3, repsMin: 8, repsMax: 12, restSec: 90 }])
    setQ('')
  }

  return (
    <div>
      <ul className="sheet-list">
        {items.map((it, i) => {
          const unit = isCardio(it) ? 'minutes' : 'reps'
          return (
            <li key={`${it.libId ?? it.name}-${i}`}>
              <strong>{it.name ?? 'Exercise'}</strong>{' '}
              {!isCardio(it) && (
                <label>
                  Sets for {it.name}
                  <input inputMode="numeric" value={it.sets} onChange={(e) => patch(i, { sets: clampInt(e.target.value, 1, 20, it.sets) })} />
                </label>
              )}{' '}
              <label>
                {`Min ${unit} for ${it.name}`}
                <input inputMode="numeric" value={it.repsMin} onChange={(e) => { const v = clampInt(e.target.value, 1, 300, it.repsMin); patch(i, { repsMin: v, repsMax: Math.max(v, it.repsMax) }) }} />
              </label>{' '}
              <label>
                {`Max ${unit} for ${it.name}`}
                <input inputMode="numeric" value={it.repsMax} onChange={(e) => patch(i, { repsMax: Math.max(it.repsMin, clampInt(e.target.value, 1, 300, it.repsMax)) })} />
              </label>{' '}
              <button type="button" aria-label={`Move ${it.name} up`} onClick={() => move(i, -1)}>Up</button>{' '}
              <button type="button" aria-label={`Move ${it.name} down`} onClick={() => move(i, 1)}>Down</button>{' '}
              <button type="button" aria-label={`Remove ${it.name}`} onClick={() => onChange(items.filter((_, k) => k !== i))}>Remove</button>
            </li>
          )
        })}
      </ul>
      {items.length === 0 && <p className="muted">No exercises yet. Search below to add some.</p>}
      <label>
        Add exercise
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the library" />
      </label>
      <ul className="sheet-list">
        {results.map((e) => (
          <li key={e.libId}>
            <button type="button" onClick={() => add(e)}>Add {e.name}</button>
          </li>
        ))}
      </ul>
      {!missing ? (
        <button type="button" onClick={() => setMissing(true)}>Can&apos;t find it? Add your own exercise</button>
      ) : (
        <MissingExercise
          db={db}
          lib={lib}
          initialName={q}
          onCreated={(e) => {
            onChange([...items, { name: e.name, exerciseId: e.id, sets: 3, repsMin: 8, repsMax: 12, restSec: 90 }])
            setMissing(false)
            setQ('')
          }}
        />
      )}
    </div>
  )
}
