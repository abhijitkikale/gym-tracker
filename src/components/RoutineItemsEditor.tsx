import type { LibraryExercise } from '../data/libraryTypes'
import type { GymDb } from '../db/db'
import type { RoutineItem } from '../db/types'
import { ExerciseInfoFor } from './ExerciseInfo'
import ExercisePicker from './ExercisePicker'
import NumberField from './NumberField'

const isCardio = (it: RoutineItem) => !!it.libId?.startsWith('lib:cardio-')

/** Exercise list for one day: sets, min and max reps, order, search, and adding a missing exercise. */
export default function RoutineItemsEditor({ db, items, onChange, dayType, lib }: { db: GymDb; items: RoutineItem[]; onChange: (items: RoutineItem[]) => void; dayType?: string; lib: LibraryExercise[] }) {
  const picked = (x: LibraryExercise) => items.findIndex((it) => it.libId === x.libId)
  const tick = (x: LibraryExercise) => {
    const at = picked(x)
    if (at >= 0) onChange(items.filter((_, k) => k !== at))
    else add(x)
  }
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
  }

  return (
    <div>
      <ExercisePicker
        db={db}
        lib={lib}
        mode="many"
        dayType={dayType}
        isPicked={(e) => picked(e) >= 0}
        onPick={tick}
        onCreated={(e) => onChange([...items, { name: e.name, exerciseId: e.id, sets: 3, repsMin: 8, repsMax: 12, restSec: 90 }])}
      />
      {items.length > 0 && <h3>Your day ({items.length})</h3>}
      <ul className="sheet-list">
        {items.map((it, i) => {
          const unit = isCardio(it) ? 'minutes' : 'reps'
          return (
            <li key={`${it.libId ?? it.name}-${i}`}>
              <strong>{it.name ?? 'Exercise'}</strong>{' '}
              <ExerciseInfoFor libId={it.libId} name={it.name} lib={lib} db={db} />{' '}
              {!isCardio(it) && (
                <label>
                  Sets for {it.name}
                  <NumberField label={`Sets for ${it.name}`} value={it.sets} min={1} max={20} onCommit={(n) => patch(i, { sets: n })} />
                </label>
              )}{' '}
              <label>
                {`Min ${unit} for ${it.name}`}
                <NumberField label={`Min ${unit} for ${it.name}`} value={it.repsMin} min={1} max={300} onCommit={(n) => patch(i, { repsMin: n, repsMax: Math.max(n, it.repsMax) })} />
              </label>{' '}
              <label>
                {`Max ${unit} for ${it.name}`}
                <NumberField label={`Max ${unit} for ${it.name}`} value={it.repsMax} min={1} max={300} onCommit={(n) => patch(i, { repsMax: Math.max(it.repsMin, n) })} />
              </label>{' '}
              {!isCardio(it) && (
                <>
                  <label className="inline-check">
                    <input type="checkbox" checked={!!it.warmup} onChange={(e) => patch(i, { warmup: e.target.checked || undefined })} /> Warm-up set first
                  </label>{' '}
                  <label className="inline-check">
                    <input type="checkbox" checked={!!it.drop} onChange={(e) => patch(i, { drop: e.target.checked || undefined })} /> Drop set at the end
                  </label>{' '}
                </>
              )}
              <button type="button" aria-label={`Move ${it.name} up`} onClick={() => move(i, -1)}>Up</button>{' '}
              <button type="button" aria-label={`Move ${it.name} down`} onClick={() => move(i, 1)}>Down</button>{' '}
              <button type="button" aria-label={`Remove ${it.name}`} onClick={() => onChange(items.filter((_, k) => k !== i))}>Remove</button>
            </li>
          )
        })}
      </ul>
      {items.length === 0 && <p className="muted">No exercises yet. Tick some above.</p>}
    </div>
  )
}
