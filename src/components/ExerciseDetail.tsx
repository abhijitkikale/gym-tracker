import { useEffect, useMemo, useState } from 'react'
import type { LibraryExercise } from '../data/libraryTypes'
import { DISCLAIMER, RISK_LABELS } from '../data/precautions'
import type { GymDb } from '../db/db'
import { ensureExerciseForLib } from '../db/exerciseRepo'
import type { Exercise, Profile, SetEntry } from '../db/types'
import { setsForExercise } from '../db/workoutRepo'
import { muscleLabel } from '../lib/muscles'
import { estimate1RM, exerciseRecords, historyByDate } from '../lib/records'
import { sentence } from '../lib/text'
import { kgToDisplay } from '../lib/units'
import LineChart, { type ChartPoint } from './LineChart'
import HeatBody from './HeatBody'
import { exerciseImage } from '../assets/exerciseImages'
import { libImageUrls } from '../lib/libImages'
import { parseVideoUrl } from '../lib/videoUrl'
import ExerciseLinks from './ExerciseLinks'
import ExerciseArt from './ExerciseArt'

type Tab = 'guide' | 'history' | 'records' | 'charts'
const TABS: { id: Tab; label: string }[] = [
  { id: 'guide', label: 'Guide' },
  { id: 'history', label: 'History' },
  { id: 'records', label: 'Records' },
  { id: 'charts', label: 'Charts' },
]

const r1 = (n: number) => Math.round(n * 10) / 10

interface Props {
  db: GymDb
  profile: Profile
  /** Library entry, when the exercise is in the bundled library. */
  entry?: LibraryExercise
  /** The shared exercise row, when it exists (custom exercises always have one). */
  row?: Exercise
  onBack: () => void
  /** Called with the exercise row id once it exists, to start logging it. */
  onUse?: (exerciseId: string) => void
}

export default function ExerciseDetail({ db, profile, entry, row, onBack, onUse }: Props) {
  const [tab, setTab] = useState<Tab>('guide')
  const [sets, setSets] = useState<SetEntry[]>([])
  const unit = profile.weightUnit
  const name = entry?.name ?? row?.name ?? 'Exercise'
  const [videoUrl, setVideoUrl] = useState<string | undefined>(row?.videoUrl)
  const [link, setLink] = useState('')
  const [linkError, setLinkError] = useState('')
  const rowId = row?.id
  const picture = exerciseImage(row?.id, row?.libId, entry?.libId)
  const openPics = libImageUrls(entry?.libId ?? row?.libId)

  /** Saves (or removes, with null) the user's own video link on the exercise row. */
  const saveVideo = async (raw: string | null) => {
    let url: string | undefined
    if (raw !== null) {
      const ok = parseVideoUrl(raw)
      if (!ok) return setLinkError('Paste a YouTube link, for example https://youtube.com/watch?v=...')
      url = ok
    }
    setLinkError('')
    const target = row ?? (entry ? await ensureExerciseForLib(db, entry) : undefined)
    if (!target) return
    await db.exercises.update(target.id, { videoUrl: url })
    setVideoUrl(url)
    setLink('')
  }

  useEffect(() => {
    let cancelled = false
    if (!rowId) return
    setsForExercise(db, profile.id, rowId)
      .then((s) => {
        if (!cancelled) setSets(s)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, profile.id, rowId])

  const records = useMemo(() => exerciseRecords(sets), [sets])
  const history = useMemo(() => historyByDate(sets), [sets])
  const e1rmPoints = useMemo<ChartPoint[]>(() => {
    const byDate = new Map<string, number>()
    for (const s of sets) {
      if (s.warmup) continue
      const v = estimate1RM(s.weightKg, s.reps, 'epley')
      if (v !== null) byDate.set(s.date, Math.max(byDate.get(s.date) ?? 0, v))
    }
    return [...byDate].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, v]) => ({ date, value: r1(kgToDisplay(v, unit)) }))
  }, [sets, unit])
  const volumePoints = useMemo<ChartPoint[]>(() => {
    const byDate = new Map<string, number>()
    for (const s of sets) if (!s.warmup) byDate.set(s.date, (byDate.get(s.date) ?? 0) + s.weightKg * s.reps)
    return [...byDate].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([date, v]) => ({ date, value: Math.round(kgToDisplay(v, unit)) }))
  }, [sets, unit])

  const use = async () => {
    if (!onUse) return
    if (row) return onUse(row.id)
    if (entry) onUse((await ensureExerciseForLib(db, entry)).id)
  }
  const w = (kg: number) => `${r1(kgToDisplay(kg, unit))} ${unit}`

  return (
    <section className="gym exercise-detail">
      <button type="button" onClick={onBack}>
        Back
      </button>
      <h1>{name}</h1>
      <div className="ex-stage">
        <ExerciseArt name={name} size={220} />
      </div>
      {openPics.length > 0 && (
        <>
          <div className="lib-thumbs">
            {openPics.map((u, i) => (
              <img key={u} src={u} alt={`${name} ${i === 0 ? 'start' : 'end'} position`} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
            ))}
          </div>
          <p className="credit">Pictures: free-exercise-db (public domain).</p>
        </>
      )}
      {picture && <img className="exercise-photo" src={picture} alt={`${name} demonstration`} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />}
      <div className="chip-row" role="tablist" aria-label="Exercise sections">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'guide' && (
        <div>
          {entry ? (
            <>
              <HeatBody levels={Object.fromEntries([...entry.secondary.map((m) => [m, 2]), ...entry.primary.map((m) => [m, 4])])} />
              <ul className="sheet-list">
                <li>Equipment: {sentence(entry.equipment)}</li>
                <li>Level: {sentence(entry.level)}</li>
                <li>Primary muscles: {entry.primary.map(muscleLabel).join(', ') || 'None listed'}</li>
                <li>Secondary muscles: {entry.secondary.map(muscleLabel).join(', ') || 'None listed'}</li>
              </ul>
              <h2>How to do it</h2>
              <ol>
                {entry.steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
              {entry.tips.length > 0 && (
                <>
                  <h2>Tips</h2>
                  <ul>{entry.tips.map((s, i) => <li key={i}>{s}</li>)}</ul>
                </>
              )}
              {entry.mistakes.length > 0 && (
                <>
                  <h2>Common mistakes</h2>
                  <ul>{entry.mistakes.map((s, i) => <li key={i}>{s}</li>)}</ul>
                </>
              )}
              <h2>Precautions</h2>
              {entry.riskTags.length > 0 ? (
                <ul>{entry.riskTags.map((t) => <li key={t}>{RISK_LABELS[t]}</li>)}</ul>
              ) : (
                <p className="muted">No special precautions listed.</p>
              )}
              <p className="muted">{DISCLAIMER}</p>
            </>
          ) : (
            <p className="muted">This is your own exercise, so there is no guide. Group: {sentence(row?.group ?? '')}.</p>
          )}
          <h2>Watch a video</h2>
          <ExerciseLinks name={name} muscle={entry?.primary[0]} group={row?.group} videoUrl={videoUrl} db={db} libId={row?.libId ?? entry?.libId} />
          {videoUrl && (
            <button type="button" onClick={() => void saveVideo(null)}>
              Remove my video link
            </button>
          )}
          <label className="wide">
            Paste a YouTube link to keep it here
            <input value={link} inputMode="url" placeholder="https://youtube.com/watch?v=..." onChange={(e) => setLink(e.target.value)} />
          </label>
          <button type="button" onClick={() => void saveVideo(link)}>
            Save video link
          </button>
          {linkError && (
            <p role="alert" className="error">
              {linkError}
            </p>
          )}
          <p className="muted">Links open YouTube in a new tab. No video is stored in this app.</p>
        </div>
      )}

      {tab === 'history' && (
        <div>
          {history.length === 0 && <p className="muted">No sets logged for this exercise yet.</p>}
          {history.map((d) => (
            <div key={d.date}>
              <h2>{d.date}</h2>
              <ul className="sheet-list">
                {d.sets.map((s) => (
                  <li key={s.id}>
                    {w(s.weightKg)} × {s.reps}
                    {s.warmup ? ' (warm-up)' : ''}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {tab === 'records' && (
        <div>
          {!records && <p className="muted">No records yet. Log a set to set your first one.</p>}
          {records && (
            <ul className="sheet-list">
              <li>
                Best set: {w(records.bestSet.weightKg)} × {records.bestSet.reps} ({records.bestSet.date})
              </li>
              <li>
                Biggest day: {w(records.bestVolumeDay.volume)} total ({records.bestVolumeDay.date})
              </li>
              {records.best1RM && (
                <li>
                  Best estimated 1RM: {w(records.best1RM.value)} ({records.best1RM.date})
                </li>
              )}
            </ul>
          )}
        </div>
      )}

      {tab === 'charts' && (
        <div>
          {sets.length === 0 && <p className="muted">Charts appear once you log sets.</p>}
          {e1rmPoints.length > 0 && (
            <>
              <h2>Estimated 1RM ({unit})</h2>
              <LineChart points={e1rmPoints} label="Estimated 1RM trend" showDates />
            </>
          )}
          {volumePoints.length > 0 && (
            <>
              <h2>Volume per day ({unit})</h2>
              <LineChart points={volumePoints} label="Volume trend" showDates />
            </>
          )}
        </div>
      )}

      {onUse && (
        <p>
          <button type="button" onClick={use}>
            Use in workout
          </button>
        </p>
      )}
    </section>
  )
}
