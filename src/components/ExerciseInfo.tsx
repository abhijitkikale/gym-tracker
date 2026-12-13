import { useState } from 'react'
import type { LibraryExercise } from '../data/libraryTypes'
import { muscleLabel } from '../lib/muscles'
import ExerciseLinks from './ExerciseLinks'

/** A small "What is this?" button that opens a plain explanation and the YouTube and MuscleWiki links. */
export default function ExerciseInfo({ e }: { e: LibraryExercise }) {
  const [open, setOpen] = useState(false)
  const first = e.steps.slice(0, 2).join(' ')
  return (
    <span className="ex-info">
      <button type="button" className="info-btn" aria-expanded={open} aria-label={`What is ${e.name}?`} onClick={() => setOpen((v) => !v)}>
        ?
      </button>
      {open && (
        <span className="ex-info-body" role="note">
          <span>
            Works {e.primary.map(muscleLabel).join(', ').toLowerCase() || 'several muscles'}
            {e.equipment ? `, with ${e.equipment.toLowerCase()}` : ''}. {e.level === 'beginner' ? 'Good for beginners.' : e.level === 'expert' ? 'Advanced.' : ''}
          </span>
          {first && <span>{first}</span>}
          <ExerciseLinks name={e.name} muscle={e.primary[0]} group={e.group} />
        </span>
      )}
    </span>
  )
}
