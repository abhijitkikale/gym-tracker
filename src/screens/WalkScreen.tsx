import { useEffect, useRef, useState } from 'react'
import { starterId } from '../data/exercises'
import type { GymDb } from '../db/db'
import { SHARED_PROFILE_ID, type Profile } from '../db/types'
import { addCardio } from '../db/workoutRepo'
import { toDateKey } from '../lib/dateKey'
import { keepAwake } from '../lib/wakeLock'
import {
  addFix,
  breakSegment,
  emptyTrack,
  formatDuration,
  formatPace,
  routeToPolylines,
  sampleRoute,
  type Track,
} from '../lib/walkTracker'

type Phase = 'idle' | 'tracking' | 'summary'
type Mode = 'Walking' | 'Running'

const BLOCKED = 'Location is blocked. Allow location for this site in your browser settings.'

interface Summary {
  ms: number
  km: number
  segments: Track['segments']
}

export default function WalkScreen({ db, profile, onBack }: { db: GymDb; profile: Profile; onBack: () => void }) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [mode, setMode] = useState<Mode>('Walking')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [now, setNow] = useState(0)
  const [km, setKm] = useState(0)
  const [summary, setSummary] = useState<Summary | null>(null)
  const track = useRef<Track>(emptyTrack())
  const startedAt = useRef(0)
  const watchId = useRef<number | null>(null)
  const release = useRef<(() => void) | null>(null)
  const hidden = useRef(false)

  const cleanup = () => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current)
    watchId.current = null
    release.current?.()
    release.current = null
  }
  useEffect(() => cleanup, [])

  // A locked screen or background tab stops location updates: break the line instead of joining the gap.
  useEffect(() => {
    if (phase !== 'tracking') return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        hidden.current = true
        track.current = breakSegment(track.current)
      } else if (hidden.current) {
        hidden.current = false
        setNotice('Tracking was paused while the screen was off')
        void keepAwake().then((r) => {
          release.current?.()
          release.current = r
        })
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [phase])

  const start = async () => {
    setError('')
    setNotice('')
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      return setError('Location only works on a secure page. Open the app from its https link, or from localhost, and try again.')
    }
    if (!navigator.geolocation) return setError('Location is not available on this device.')
    track.current = emptyTrack()
    hidden.current = false
    startedAt.current = Date.now()
    setNow(startedAt.current)
    setKm(0)
    setPhase('tracking')
    release.current = await keepAwake()
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        if (hidden.current) return
        track.current = addFix(track.current, {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        })
        setKm(track.current.distanceM / 1000)
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          cleanup()
          setPhase('idle')
          setError(BLOCKED)
        } else setNotice('Location is not available right now. Still trying.')
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 },
    )
  }

  const stop = () => {
    cleanup()
    setSummary({ ms: Date.now() - startedAt.current, km: track.current.distanceM / 1000, segments: track.current.segments })
    setPhase('summary')
  }

  const save = async () => {
    if (!summary) return
    try {
      const id = starterId('cardio', mode)
      if (!(await db.exercises.get(id))) {
        await db.exercises.add({ id, profileId: SHARED_PROFILE_ID, name: mode, group: 'cardio', custom: false })
      }
      const km2 = Math.round(summary.km * 100) / 100
      await addCardio(
        db,
        profile.id,
        toDateKey(new Date()),
        id,
        { minutes: Math.max(0.1, Math.round(summary.ms / 6000) / 10), ...(km2 > 0 ? { km: km2 } : {}) },
        sampleRoute(summary.segments),
      )
      setSummary(null)
      setNotice(`Saved to today's cardio as ${mode.toLowerCase()}.`)
      setPhase('idle')
    } catch {
      setError('Could not save. Please try again.')
    }
  }

  if (phase === 'tracking') {
    return (
      <div className="walk-black" data-testid="walk-black">
        <div className="walk-timer" aria-label="Elapsed time">
          {formatDuration(now - startedAt.current)}
        </div>
        <div className="walk-dist" aria-label="Distance">
          {km.toFixed(2)} km
        </div>
        {notice && <p className="walk-note">{notice}</p>}
        <div className="walk-actions">
          <button type="button" disabled>
            Start
          </button>
          <button type="button" onClick={stop}>
            Stop
          </button>
        </div>
      </div>
    )
  }

  if (phase === 'summary' && summary) {
    const lines = routeToPolylines(summary.segments, 280, 160)
    return (
      <section className="gym">
        <h1>{mode === 'Walking' ? 'Walk' : 'Run'} summary</h1>
        <div className="card walk-summary">
          <p>
            <strong>Duration</strong> {formatDuration(summary.ms)}
          </p>
          <p>
            <strong>Distance</strong> {summary.km.toFixed(2)} km
          </p>
          <p>
            <strong>Average pace</strong> {formatPace(summary.ms, summary.km)}
          </p>
          {lines.length > 0 && (
            <svg viewBox="0 0 280 160" role="img" aria-label="Route" className="walk-route">
              {lines.map((p, i) => (
                <polyline key={i} points={p} fill="none" stroke="var(--red-hi)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              ))}
            </svg>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button type="button" className="primary" onClick={() => void save()}>
            Save
          </button>{' '}
          <button
            type="button"
            onClick={() => {
              setSummary(null)
              setPhase('idle')
            }}
          >
            Discard
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="gym">
      <button type="button" onClick={onBack}>
        Back
      </button>
      <h1>Walk tracker</h1>
      <p className="muted">Keep this screen on while you walk or run. The screen stays black to save battery.</p>
      <div role="radiogroup" aria-label="Activity" className="walk-modes">
        {(['Walking', 'Running'] as Mode[]).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} className={mode === m ? 'primary' : ''} onClick={() => setMode(m)}>
            {m === 'Walking' ? 'Walk' : 'Run'}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <p>
        <button type="button" className="primary" onClick={() => void start()}>
          Start
        </button>
      </p>
    </section>
  )
}
