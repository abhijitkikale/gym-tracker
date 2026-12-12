import { useState } from 'react'
import type { LibraryExercise } from '../data/libraryTypes'
import type { GymDb } from '../db/db'
import { addCustomExercise } from '../db/exerciseRepo'
import { MUSCLE_GROUPS, type Exercise, type MuscleGroup } from '../db/types'
import { muscleLabel } from '../lib/muscles'
import SimilarHint from './SimilarHint'

/** Lets the user add an exercise that is missing from the library. */
export default function MissingExercise({ db, lib, initialName = '', defaultGroup = 'chest', onCreated, onUseLibrary }: { db: GymDb; lib: LibraryExercise[]; initialName?: string; defaultGroup?: MuscleGroup; onCreated: (e: Exercise) => void; onUseLibrary?: (e: LibraryExercise) => void }) {
  const [name, setName] = useState(initialName)
  const [group, setGroup] = useState<MuscleGroup>(defaultGroup)
  const [error, setError] = useState('')
  const add = async () => {
    setError('')
    try {
      const e = await addCustomExercise(db, name, group, lib)
      setName('')
      onCreated(e)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the exercise.')
    }
  }
  return (
    <div className="card" aria-label="Add a missing exercise">
      <h3>Can&apos;t find it? Add your own exercise</h3>
      <label className="wide">
        Exercise name
        <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
      </label>
      <SimilarHint name={name} lib={lib} onUse={onUseLibrary} />
      <label className="wide">
        Muscle group
        <select value={group} onChange={(e) => setGroup(e.target.value as MuscleGroup)}>
          {MUSCLE_GROUPS.map((g) => (
            <option key={g} value={g}>
              {muscleLabel(g)}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button type="button" onClick={() => void add()} disabled={!name.trim()}>
        Add exercise
      </button>
    </div>
  )
}
