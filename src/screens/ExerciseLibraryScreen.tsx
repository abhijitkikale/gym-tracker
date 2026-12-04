import { sentence } from '../lib/text'
import { useCallback, useEffect, useState } from 'react'
import type { GymDb } from '../db/db'
import { addCustomExercise, listExercises } from '../db/exerciseRepo'
import type { Exercise, MuscleGroup } from '../db/types'

const GROUPS: MuscleGroup[] = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'legs', 'cardio']

export default function ExerciseLibraryScreen({ db, onBack }: { db: GymDb; onBack: () => void }) {
  const [rows, setRows] = useState<Exercise[]>([])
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
    return () => {
      cancelled = true
    }
  }, [db])

  const add = async () => {
    setError('')
    if (!name.trim()) return setError('Enter an exercise name.')
    try {
      await addCustomExercise(db, name, group)
      setName('')
      await reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add the exercise.')
    }
  }

  return (
    <section className="gym">
      <button type="button" onClick={onBack}>
        Back
      </button>
      <h1>Exercise library</h1>
      {GROUPS.map((g) => {
        const list = rows.filter((e) => e.group === g).sort((a, b) => a.name.localeCompare(b.name))
        return (
          <div key={g}>
            <h2>{g}</h2>
            <ul className="sheet-list">
              {list.map((e) => (
                <li key={e.id}>{e.name}</li>
              ))}
            </ul>
          </div>
        )
      })}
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
          {GROUPS.map((g) => (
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
