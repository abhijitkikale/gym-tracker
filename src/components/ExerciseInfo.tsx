import { useState } from 'react'
import type { LibraryExercise } from '../data/libraryTypes'
import type { GymDb } from '../db/db'
import { ensureExerciseForLib } from '../db/exerciseRepo'
import { findByLibId, normaliseName } from '../lib/library'
import { muscleLabel } from '../lib/muscles'
import { parseVideoUrl } from '../lib/videoUrl'
import ExerciseLinks from './ExerciseLinks'

interface Props {
  /** The library entry, when known. */
  e?: LibraryExercise
  /** Used when there is no library entry (own exercises, older routines). */
  name?: string
  db?: GymDb
}

/** A small "What is this?" button: a plain explanation, YouTube and MuscleWiki links, and the person's own YouTube link. */
export default function ExerciseInfo({ e, name, db }: Props) {
  const [open, setOpen] = useState(false)
  const [mine, setMine] = useState<string | undefined>()
  const [loaded, setLoaded] = useState(false)
  const [link, setLink] = useState('')
  const [error, setError] = useState('')
  const title = e?.name ?? name ?? 'Exercise'
  const first = e?.steps.slice(0, 2).join(' ') ?? ''

  const toggle = () => {
    const next = !open
    setOpen(next)
    if (next && !loaded && db) {
      setLoaded(true)
      const find = e ? db.exercises.where('libId').equals(e.libId).first() : db.exercises.filter((x) => normaliseName(x.name) === normaliseName(title)).first()
      void find.then((row) => setMine(row?.videoUrl)).catch(() => {})
    }
  }

  const save = async (raw: string | null) => {
    if (!db) return
    let url: string | undefined
    if (raw !== null) {
      const ok = parseVideoUrl(raw)
      if (!ok) return setError('Paste a YouTube link, for example https://youtube.com/watch?v=...')
      url = ok
    }
    setError('')
    const row = e ? await ensureExerciseForLib(db, e) : await db.exercises.filter((x) => normaliseName(x.name) === normaliseName(title)).first()
    if (!row) return setError('Save this exercise first, then add a link.')
    await db.exercises.update(row.id, { videoUrl: url })
    setMine(url)
    setLink('')
  }

  return (
    <>
      <button type="button" className="info-btn" aria-expanded={open} aria-label={`What is ${title}?`} onClick={toggle}>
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
          <ExerciseLinks name={title} muscle={e?.primary[0]} group={e?.group} videoUrl={mine} />
          {db && (
            <span className="ex-own-link">
              <input value={link} inputMode="url" aria-label={`Your YouTube link for ${title}`} placeholder="Add your own YouTube link" onChange={(ev) => setLink(ev.target.value)} />
              <button type="button" onClick={() => void save(link)}>
                Save link
              </button>
              {mine && (
                <button type="button" onClick={() => void save(null)}>
                  Remove my link
                </button>
              )}
              {error && (
                <span role="alert" className="error">
                  {error}
                </span>
              )}
            </span>
          )}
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
