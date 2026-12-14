import { useEffect, useState } from 'react'
import type { GymDb } from '../db/db'
import { ensureExerciseForLib } from '../db/exerciseRepo'
import { findByLibId, loadLibrary, normaliseName } from '../lib/library'
import { muscleWikiSearchUrl, parseVideoUrl, youtubeSearchUrl } from '../lib/videoUrl'

interface Props {
  name: string
  muscle?: string
  group?: string
  videoUrl?: string
  /** With a database the person can save their own YouTube link right here. */
  db?: GymDb
  libId?: string
}

/** The three video options everywhere: YouTube search, MuscleWiki search, and the person's own saved video (or a way to add one). */
export default function ExerciseLinks({ name, videoUrl, db, libId }: Props) {
  const [mine, setMine] = useState<string | undefined>(videoUrl)
  const [adding, setAdding] = useState(false)
  const [link, setLink] = useState('')
  const [error, setError] = useState('')

  useEffect(() => setMine(videoUrl), [videoUrl])
  useEffect(() => {
    if (!db || videoUrl) return
    let on = true
    const find = libId ? db.exercises.where('libId').equals(libId).first() : db.exercises.filter((x) => normaliseName(x.name) === normaliseName(name)).first()
    void find.then((row) => on && row?.videoUrl && setMine(row.videoUrl)).catch(() => {})
    return () => {
      on = false
    }
  }, [db, libId, name, videoUrl])

  const save = async (raw: string | null) => {
    if (!db) return
    let url: string | undefined
    if (raw !== null) {
      const ok = parseVideoUrl(raw)
      if (!ok) return setError('Paste a YouTube link, for example https://youtube.com/watch?v=...')
      url = ok
    }
    setError('')
    let row = libId ? await db.exercises.where('libId').equals(libId).first() : await db.exercises.filter((x) => normaliseName(x.name) === normaliseName(name)).first()
    if (!row && libId) {
      const entry = findByLibId(await loadLibrary(), libId)
      if (entry) row = await ensureExerciseForLib(db, entry)
    }
    if (!row) return setError('Save this exercise first, then add a link.')
    await db.exercises.update(row.id, { videoUrl: url })
    setMine(url)
    setLink('')
    setAdding(false)
  }

  return (
    <span className="exercise-links">
      <span>
        <a href={youtubeSearchUrl(name)} target="_blank" rel="noopener noreferrer">
          YouTube
        </a>
        {' · '}
        <a href={muscleWikiSearchUrl(name)} target="_blank" rel="noopener noreferrer">
          MuscleWiki
        </a>
        {' · '}
        {mine ? (
          <>
            <a href={mine} target="_blank" rel="noopener noreferrer">
              My video
            </a>{' '}
            {db && (
              <button type="button" className="text-link" onClick={() => void save(null)}>
                Remove
              </button>
            )}
          </>
        ) : db ? (
          <button type="button" className="text-link" aria-expanded={adding} onClick={() => setAdding((a) => !a)}>
            Add video
          </button>
        ) : (
          <span className="muted">Add video: open the exercise</span>
        )}
      </span>
      {db && adding && !mine && (
        <span className="ex-own-link">
          <input value={link} inputMode="url" aria-label={`Your YouTube link for ${name}`} placeholder="Paste your YouTube link" onChange={(e) => setLink(e.target.value)} />
          <button type="button" onClick={() => void save(link)}>
            Save link
          </button>
          {error && (
            <span role="alert" className="error">
              {error}
            </span>
          )}
        </span>
      )}
    </span>
  )
}
