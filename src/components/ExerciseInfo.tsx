import { useState } from 'react'
import type { LibraryExercise } from '../data/libraryTypes'
import type { GymDb } from '../db/db'
import { findByLibId, normaliseName } from '../lib/library'
import { muscleLabel } from '../lib/muscles'
import ExerciseLinks from './ExerciseLinks'

interface Props {
  /** The library entry, when known. */
  e?: LibraryExercise
  /** Used when there is no library entry (own exercises, older routines). */
  name?: string
  db?: GymDb
}

/** A small "What is this?" button: a plain explanation plus YouTube, MuscleWiki and the person's own video. */
export default function ExerciseInfo({ e, name, db }: Props) {
  const [open, setOpen] = useState(false)
  const title = e?.name ?? name ?? 'Exercise'
  const first = e?.steps.slice(0, 2).join(' ') ?? ''
  return (
    <>
      <button type="button" className="info-btn" aria-expanded={open} aria-label={`What is ${title}?`} onClick={() => setOpen(!open)}>
        ?
      </button>
      {open && (
        <span className="ex-info-body" role="note">
          {e && (
            <span>
              Works {e.primary.map(muscleLabel).join(', ').toLowerCase() || 'several muscles'}
              {e.equipment ? `, with ${e.equipment.toLowerCase()}` : ''}. {e.level === 'beginner' ? 'Good for beginners.' : e.level === 'expert' ? 'Advanced.' : ''}
            </span>
          )}
          {first && <span>{first}</span>}
          <ExerciseLinks name={title} muscle={e?.primary[0]} group={e?.group} db={db} libId={e?.libId} />
        </span>
      )}
    </>
  )
}

/** Looks the exercise up in the library by id (or name) and shows its info button. */
export function ExerciseInfoFor({ libId, name, lib, db }: { libId?: string; name?: string; lib: LibraryExercise[]; db?: GymDb }) {
  const entry = (libId && findByLibId(lib, libId)) || (name ? lib.find((x) => normaliseName(x.name) === normaliseName(name)) : undefined)
  return <ExerciseInfo e={entry} name={name} db={db} />
}
