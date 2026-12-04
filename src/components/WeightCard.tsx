import { useCallback, useEffect, useMemo, useState } from 'react'
import { getGoal, listReadings, saveReadingForDate } from '../db/bodyRepo'
import type { GymDb } from '../db/db'
import type { Profile } from '../db/types'
import { toDateKey } from '../lib/dateKey'
import { displayToKg, kgToDisplay } from '../lib/units'
import { parsePositive } from '../lib/validate'
import { deltaTone, summariseWeight, type DeltaTone, type WeightRange, type WeightRow } from '../lib/weightSummary'
import Icon from './Icon'
import LineChart from './LineChart'
import ScaleSheet from './ScaleSheet'

const RANGES: WeightRange[] = [7, 30, 90]
const MAX_KG = 1000

interface Props {
  db: GymDb
  profile: Profile
  /** The day the screen shows; changes at midnight. */
  dayKey: string
}

const when = (daysAgo: number): string => (daysAgo === 0 ? 'Today' : daysAgo === 1 ? 'Yesterday' : `${daysAgo} days ago`)

/** Weight change in display units, e.g. 0.5 (never negative). Differences convert linearly. */
const absShown = (kgDelta: number, unit: Profile['weightUnit']): number => kgToDisplay(Math.abs(kgDelta), unit)

function Change({ label, delta, latest, goal, unit }: { label: string; delta: number | null; latest: number; goal: number | null; unit: Profile['weightUnit'] }) {
  if (delta === null) {
    return (
      <li className="weight-change" data-tone="none">
        <span>{label}</span>
        <strong>--</strong>
      </li>
    )
  }
  const tone: DeltaTone = deltaTone(delta, latest, goal)
  const amount = absShown(delta, unit)
  const flat = tone === 'flat' || amount === 0
  const dir = flat ? 'no change' : delta < 0 ? 'down' : 'up'
  return (
    <li className="weight-change" data-tone={flat ? 'flat' : tone} aria-label={`${label}: ${flat ? 'no change' : `${dir} ${amount} ${unit}`}`}>
      <span>{label}</span>
      <strong aria-hidden="true">{flat ? '= 0' : `${delta < 0 ? '▼' : '▲'} ${amount}`}</strong>
    </li>
  )
}

export default function WeightCard({ db, profile, dayKey }: Props) {
  const unit = profile.weightUnit
  const pid = profile.id
  const [rows, setRows] = useState<(WeightRow & { id?: string })[]>([])
  const [goalKg, setGoalKg] = useState<number | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [range, setRange] = useState<WeightRange>(30)
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [weighing, setWeighing] = useState(false)

  const load = useCallback(async () => {
    const [r, g] = await Promise.all([listReadings(db, pid, 'weight'), getGoal(db, pid, 'weight')])
    setRows(r.map((x) => ({ date: x.date, value: x.value })))
    setGoalKg(g)
    setLoaded(true)
  }, [db, pid])

  useEffect(() => {
    let cancelled = false
    Promise.all([listReadings(db, pid, 'weight'), getGoal(db, pid, 'weight')])
      .then(([r, g]) => {
        if (cancelled) return
        setRows(r.map((x) => ({ date: x.date, value: x.value })))
        setGoalKg(g)
        setLoaded(true)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, pid])

  const summary = useMemo(() => summariseWeight(rows, dayKey, range), [rows, dayKey, range])
  const latest = summary.latest
  const hasToday = latest !== null && latest.daysAgo === 0
  const todayShown = hasToday ? String(kgToDisplay(latest.value, unit)) : ''
  const points = summary.series.map((p) => ({ date: p.date, value: kgToDisplay(p.value, unit) }))

  const openAdd = () => {
    setError('')
    setText(todayShown)
    setAdding(true)
  }

  const save = async () => {
    setError('')
    const trimmed = text.trim()
    if (hasToday && trimmed === todayShown) {
      // Unchanged: keep the stored (unrounded) value as it is.
      setAdding(false)
      return
    }
    const shown = parsePositive(trimmed, 1_000_000)
    const kg = shown === null ? null : displayToKg(shown, unit)
    if (kg === null || kg <= 0 || kg > MAX_KG) return setError('Enter a valid weight.')
    try {
      await saveReadingForDate(db, pid, 'weight', toDateKey(new Date()), kg)
      setAdding(false)
      await load()
    } catch {
      setError('Could not save. Check the value.')
    }
  }

  const chartLabel = (() => {
    if (!latest) return 'Weight chart, no readings'
    const base = `Weight chart, last ${range} days. Latest ${kgToDisplay(latest.value, unit)} ${unit}, ${when(latest.daysAgo).toLowerCase()}`
    if (summary.deltaPrev === null) return `${base}. Only one reading so far.`
    const amt = absShown(summary.deltaPrev, unit)
    const trend = amt === 0 ? 'No change' : `${summary.deltaPrev < 0 ? 'Down' : 'Up'} ${amt} ${unit}`
    return `${base}. ${trend} since the previous reading.`
  })()

  return (
    <section className="card weight-card" aria-label="Weight">
      <h2><Icon name="scale" size={18} /> Weight</h2>

      {loaded && !latest && <p className="empty">No weight logged yet. Add your first weight.</p>}

      {latest && (
        <>
          <p className="weight-latest" role="status">
            <strong>{`${kgToDisplay(latest.value, unit)} ${unit}`}</strong>
            <small>{when(latest.daysAgo)}</small>
          </p>
          <ul className="weight-changes" aria-label="Weight changes">
            <Change label="Previous" delta={summary.deltaPrev} latest={latest.value} goal={goalKg} unit={unit} />
            <Change label="7 days" delta={summary.delta7} latest={latest.value} goal={goalKg} unit={unit} />
            <Change label="30 days" delta={summary.delta30} latest={latest.value} goal={goalKg} unit={unit} />
          </ul>

          <div role="group" aria-label="Chart range" className="chip-row weight-range">
            {RANGES.map((r) => (
              <button type="button" key={r} aria-pressed={range === r} className={range === r ? 'selected' : undefined} onClick={() => setRange(r)}>
                {`${r} days`}
              </button>
            ))}
          </div>
          {points.length > 0 ? (
            <>
              <LineChart points={points} label={chartLabel} goal={goalKg !== null ? kgToDisplay(goalKg, unit) : undefined} />
              <p className="muted weight-minmax">
                {`Min ${kgToDisplay(summary.min!, unit)} ${unit}`} <span aria-hidden="true">&middot;</span>{' '}
                {`Max ${kgToDisplay(summary.max!, unit)} ${unit}`}
              </p>
            </>
          ) : (
            <p className="muted">{`No readings in the last ${range} days.`}</p>
          )}
        </>
      )}

      {adding ? (
        <div className="weight-form">
          <label>
            {`Weight (${unit})`}
            <input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <button type="button" className="primary" onClick={save}>
            {hasToday ? 'Save today' : 'Save weight'}
          </button>
          <button type="button" onClick={() => setAdding(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <div className="weight-actions">
          <button type="button" className="primary" onClick={openAdd}>
            {hasToday ? 'Update today' : 'Add weight'}
          </button>
          <button type="button" onClick={() => setWeighing(true)}>
            Weigh with scale
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      {weighing && (
        <ScaleSheet
          unit={unit}
          onClose={() => setWeighing(false)}
          onSave={async (kg) => {
            await saveReadingForDate(db, pid, 'weight', toDateKey(new Date()), kg)
            await load()
          }}
        />
      )}
    </section>
  )
}
