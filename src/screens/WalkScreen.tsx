import { useEffect, useRef, useState } from 'react'
import { starterId } from '../data/exercises'
import type { GymDb } from '../db/db'
import { SHARED_PROFILE_ID, type Profile } from '../db/types'
import { addCardio } from '../db/workoutRepo'
import { toDateKey } from '../lib/dateKey'
import WalkMap, { type RawFix } from '../components/WalkMap'
import { alertKm, alertPaused, alertResumed, kmReached, startSilentLoop } from '../lib/walkAlerts'
import { keepAwake } from '../lib/wakeLock'
import {
  addManualKm,
  clearActive,
  finishWalk,
  formatDuration,
  formatPace,
  loadActive,
  markHidden,
  newWalk,
  resumeWalk,
  routeToPolylines,
  saveActive,
  walkAddFix,
  MAX_ACCURACY_M,
  type ActiveWalk,
  type Gap,
} from '../lib/walkTracker'

type Phase = 'idle' | 'recover' | 'tracking' | 'summary'
type Mode = ActiveWalk['mode']

const IPHONE = typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent)
const BLOCKED = IPHONE
  ? 'Location is blocked. On iPhone: Settings, Privacy and Security, Location Services, turn it on, then set Safari Websites (or this app) to While Using.'
  : 'Location is blocked. Allow location for this site in your browser settings.'
const SAVE_EVERY_MS = 10000

type Summary = ReturnType<typeof finishWalk>

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
const mins = (ms: number) => `${Math.max(1, Math.round(ms / 60000))} min`

export default function WalkScreen({ db, profile, onBack }: { db: GymDb; profile: Profile; onBack: () => void }) {
  const [recovered] = useState(loadActive)
  const [phase, setPhase] = useState<Phase>(recovered ? 'recover' : 'idle')
  const [mode, setMode] = useState<Mode>(recovered?.mode ?? 'Walking')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [now, setNow] = useState(0)
  const [km, setKm] = useState(0)
  const [manual, setManual] = useState(0)
  const [gap, setGap] = useState<Gap | null>(null)
  const [adding, setAdding] = useState(false)
  const [addText, setAddText] = useState('')
  const [hint, setHint] = useState(true)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [showMap, setShowMap] = useState(true)
  const [here, setHere] = useState<{ p: [number, number]; accuracy: number } | null>(null)
  const raw = useRef<RawFix[]>([])
  const walk = useRef<ActiveWalk>(recovered ?? newWalk('Walking', 0))
  const watchId = useRef<number | null>(null)
  const release = useRef<(() => void) | null>(null)
  const hidden = useRef(false)
  const stopLoop = useRef<(() => void) | null>(null)
  const alerts = profile.walkAlerts !== false
  const kmAlerts = profile.walkKmAlerts !== false
  const announced = useRef(0)

  const update = (w: ActiveWalk, persist = true) => {
    walk.current = w
    if (persist) saveActive(w)
  }
  const stopWatch = () => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current)
    watchId.current = null
  }
  const cleanup = () => {
    stopWatch()
    release.current?.()
    release.current = null
    stopLoop.current?.()
    stopLoop.current = null
  }
  useEffect(() => cleanup, [])

  const watch = () => {
    stopWatch()
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        if (hidden.current) return
        const { latitude: lat, longitude: lon, accuracy } = pos.coords
        update(walkAddFix(walk.current, { lat, lon, accuracy }, Date.now()))
        const now = walk.current.distanceM / 1000
        setKm(now)
        const reached = kmReached(announced.current, now)
        if (reached > 0) {
          announced.current = reached
          if (kmAlerts) alertKm(reached, Date.now() - walk.current.startedAt, profile.voiceLang, profile.voiceName)
        }
        raw.current = [...raw.current.slice(-399), { p: [lat, lon], accuracy, used: accuracy <= MAX_ACCURACY_M }]
        setHere({ p: [lat, lon], accuracy })
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          cleanup()
          setPhase('idle')
          setError(BLOCKED)
        } else setNotice(IPHONE ? 'No location yet. Check Location Services is on, stay outdoors with a clear sky and keep this screen open. Still trying.' : 'Location is not available right now. Still trying.')
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 },
    )
  }
  const hold = () =>
    void keepAwake().then((r) => {
      release.current?.()
      release.current = r
    })

  // A locked screen stops location updates and releases the wake lock: remember the gap, then pick the walk back up.
  useEffect(() => {
    if (phase !== 'tracking') return
    let lastSave = Date.now()
    const timer = setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (!hidden.current && t - lastSave >= SAVE_EVERY_MS) {
        lastSave = t
        update({ ...walk.current, updatedAt: t })
      }
    }, 1000)
    const onHide = () => {
      if (hidden.current) return
      hidden.current = true
      update(markHidden(walk.current, Date.now()))
      if (alerts) alertPaused(profile.voiceLang, profile.voiceName)
    }
    const onVis = () => {
      const t = Date.now()
      if (document.visibilityState === 'hidden') {
        onHide()
      } else if (hidden.current) {
        hidden.current = false
        const r = resumeWalk(walk.current, t)
        update(r.walk)
        setNow(t)
        if (r.gap) {
          setGap(r.gap)
          if (alerts) alertResumed(r.gap.to - r.gap.from, profile.voiceLang, profile.voiceName)
        }
        hold()
        watch()
      }
    }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pagehide', onHide)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pagehide', onHide)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  const track = async (w: ActiveWalk, g: Gap | null) => {
    update(w)
    hidden.current = false
    setGap(g)
    setAdding(false)
    setAddText('')
    setHint(true)
    setNow(Date.now())
    setKm(w.distanceM / 1000)
    setManual(w.manualKm)
    setMode(w.mode)
    raw.current = []
    announced.current = Math.floor(w.distanceM / 1000)
    setHere(null)
    setPhase('tracking')
    // Ask for location first, inside the tap: iPhone only shows its permission prompt then, and a slow
    // wake-lock request must never hold the tracking back.
    watch()
    void keepAwake().then((r) => {
      release.current?.()
      release.current = r
    })
    if (profile.walkKeepRunning) stopLoop.current = startSilentLoop()
  }

  const start = async () => {
    setError('')
    setNotice('')
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      return setError('Location only works on a secure page. Open the app from its https link, or from localhost, and try again.')
    }
    if (!navigator.geolocation) return setError('Location is not available on this device.')
    await track(newWalk(mode, Date.now()), null)
  }

  const continueWalk = async () => {
    if (!navigator.geolocation) return setError('Location is not available on this device.')
    const r = resumeWalk(walk.current, Date.now())
    await track(r.walk, r.gap)
  }

  const finish = (endAt: number) => {
    cleanup()
    setGap(null)
    setSummary(finishWalk(walk.current, endAt))
    setPhase('summary')
  }

  const addDistance = () => {
    const v = parseFloat(addText.replace(',', '.'))
    if (v > 0) {
      update(addManualKm(walk.current, v))
      setManual(walk.current.manualKm)
    }
    setAdding(false)
    setAddText('')
  }

  const discard = () => {
    clearActive()
    setSummary(null)
    setPhase('idle')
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
        summary.segments,
      )
      clearActive()
      setSummary(null)
      setNotice(`Saved to today's cardio as ${mode.toLowerCase()}.`)
      setPhase('idle')
    } catch {
      setError('Could not save. Please try again.')
    }
  }

  if (phase === 'recover') {
    const last = walk.current.hiddenAt ?? walk.current.updatedAt
    return (
      <section className="gym">
        <h1>Walk in progress</h1>
        <div className="card">
          <p>
            A {walk.current.mode === 'Walking' ? 'walk' : 'run'} started at {clock(walk.current.startedAt)} was not finished. Last recorded at {clock(last)},{' '}
            {(walk.current.distanceM / 1000).toFixed(2)} km so far.
          </p>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button type="button" className="primary" onClick={() => void continueWalk()}>
            Continue walk
          </button>{' '}
          <button type="button" onClick={() => finish(last)}>
            Finish and save
          </button>{' '}
          <button type="button" onClick={discard}>
            Discard
          </button>
        </div>
      </section>
    )
  }

  if (phase === 'tracking') {
    return (
      <div className="walk-black" data-testid="walk-black">
        <div className="walk-timer" aria-label="Elapsed time">
          {formatDuration(now - walk.current.startedAt)}
        </div>
        <div className="walk-dist" aria-label="Distance">
          {km.toFixed(2)} km
        </div>
        {showMap && (
          <>
            <WalkMap segments={walk.current.segments} raw={raw.current} here={here} />
            <p className="walk-note">{here ? `GPS accuracy ±${Math.round(here.accuracy)} m${here.accuracy > MAX_ACCURACY_M ? ' (too weak, ignored)' : ''}. Orange dots were ignored.` : 'Waiting for GPS…'}</p>
          </>
        )}
        {manual > 0 && <p className="walk-note">+ {manual.toFixed(2)} km added by you</p>}
        {gap && (
          <div className="walk-note" role="status">
            <p>
              Screen was off from {clock(gap.from)} to {clock(gap.to)} ({mins(gap.to - gap.from)}). That part is not in the route.
            </p>
            {adding ? (
              <p>
                <input type="text" inputMode="decimal" aria-label="Missed distance in km" placeholder="km" value={addText} onChange={(e) => setAddText(e.target.value)} />{' '}
                <button type="button" onClick={addDistance}>
                  Add
                </button>
              </p>
            ) : (
              <button type="button" onClick={() => setAdding(true)}>
                Add distance for that time
              </button>
            )}{' '}
            <button
              type="button"
              onClick={() => {
                setGap(null)
                setAdding(false)
              }}
            >
              Keep going
            </button>
          </div>
        )}
        {notice && <p className="walk-note">{notice}</p>}
        {hint && !gap && (
          <p className="walk-note" style={{ opacity: 0.5 }}>
            Keep the screen on. If the phone locks, tracking pauses until you unlock it.
          </p>
        )}
        <div className="walk-actions">
          <button type="button" disabled>
            Start
          </button>
          <button type="button" onClick={() => finish(Date.now())}>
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
            <strong>Distance recorded</strong> {summary.recordedKm.toFixed(2)} km
          </p>
          {summary.manualKm > 0 && (
            <p>
              <strong>Added by you</strong> {summary.manualKm.toFixed(2)} km
            </p>
          )}
          {summary.gaps.count > 0 && (
            <p>
              <strong>Gaps</strong> {summary.gaps.count} (total time off {Math.round(summary.gaps.ms / 60000)} min)
            </p>
          )}
          <p>
            <strong>Average pace</strong> {formatPace(summary.ms, summary.km)}
          </p>
          {showMap && summary.segments.flat().length > 0 && <WalkMap segments={summary.segments} raw={raw.current} fit />}
          {!showMap && lines.length > 0 && (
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
            onClick={discard}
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
      <p className="muted">Keep this screen on while you walk or run. With the map off the screen stays black to save battery.</p>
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
      <label className="walk-opt">
        <input type="checkbox" checked={showMap} onChange={(e) => setShowMap(e.target.checked)} />
        <span>
          Show a map while I walk
          <span className="muted hint"> Map pictures come from OpenStreetMap, which can tell roughly where you are. Untick to keep everything on the phone and use the black screen.</span>
        </span>
      </label>
      <p>
        <button type="button" className="primary" onClick={() => void start()}>
          Start
        </button>
      </p>
    </section>
  )
}
