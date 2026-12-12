import type { LibraryExercise } from '../data/libraryTypes'
import { findSimilar } from '../lib/similar'

/** Warns when a typed exercise name is already in the library and offers to use that one. */
export default function SimilarHint({ name, lib, onUse }: { name: string; lib: LibraryExercise[]; onUse?: (e: LibraryExercise) => void }) {
  const found = findSimilar(name, lib)
  if (found.length === 0) return null
  return (
    <div role="status" className="similar-hint">
      <p className="muted">Already in the library. Use one of these so you do not get a duplicate:</p>
      <ul className="sheet-list">
        {found.map((e) => (
          <li key={e.libId}>
            <span>{e.name}</span>{' '}
            {onUse && (
              <button type="button" aria-label={`Use ${e.name}`} onClick={() => onUse(e)}>
                Use this
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
