import { useEffect, useMemo, useState } from 'react'
import BarChart from '../components/BarChart'
import type { GymDb } from '../db/db'
import type { CardioEntry, Exercise, Profile, SetEntry } from '../db/types'
import {
  RANGES,
  latestPRs,
  tiles,
  volumeSeries,
  weeklyReport,
  type Range,
} from '../lib/analytics'
import { toDateKey } from '../lib/dateKey'
import { kgToDisplay } from '../lib/units'

const r0 = (n: number) => Math.round(n)
const r1 = (n: number) => Math.round(n * 10) / 10

interface Props {
  db: GymDb
  profile: Profile
  /** Injectable for tests; defaults to the current date. */
  today?: string
}

export default function AnalyticsScreen({ db, profile, today: todayProp }: Props) {
  const today = todayProp ?? toDateKey(new Date())
  const unit = profile.weightUnit
  const [sets, setSets] = useState<SetEntry[]>([])
  const [cardio, setCardio] = useState<CardioEntry[]>([])
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [loaded, setLoaded] = useState(false)
  const [range, setRange] = useState<Range>('30d')
  const [by, setBy] = useState<'week' | 'month'>('week')

  useEffect(() => {
    let cancelled = false
    Promise.all([
      db.sets.where('profileId').equals(profile.id).toArray(),
      db.cardio.where('profileId').equals(profile.id).toArray(),
      db.exercises.toArray(),
    ])
      .then(([s, c, e]) => {
        if (cancelled) return
        setSets(s)
        setCardio(c)
        setExercises(e)
        setLoaded(true)
      })
      .catch(() => setLoaded(true))
    return () => {
      cancelled = true
    }
  }, [db, profile.id])

  const nameOf = (id: string) => exercises.find((e) => e.id === id)?.name ?? id
  const life = useMemo(() => tiles(sets, cardio, 'all', today), [sets, cardio, today])
  const inRange = useMemo(() => tiles(sets, cardio, range, today), [sets, cardio, range, today])
  const prs = useMemo(() => latestPRs(sets, 5), [sets])
  const volume = useMemo(
    () => volumeSeries(sets, range, today, by).map((p) => ({ date: p.date, value: r0(kgToDisplay(p.value, unit)) })),
    [sets, range, today, by, unit],
  )
  const report = useMemo(() => weeklyReport(sets, cardio, today), [sets, cardio, today])
  const rangeLabel = RANGES.find((r) => r.id === range)!.label

  const change = report.previousVolumeKg > 0 ? Math.round(((report.volumeKg - report.previousVolumeKg) / report.previousVolumeKg) * 100) : null

  return (
    <section className="analytics">
      {loaded && sets.length === 0 && cardio.length === 0 && <p className="muted">Log a workout and your analytics will appear here.</p>}

      <section className="card" aria-label="Lifetime">
        <h2>Lifetime</h2>
        <p>
          {life.workouts} workouts · {r0(kgToDisplay(life.volumeKg, unit))} {unit} lifted · {life.records} records
        </p>
      </section>

      <section className="card" aria-label="Latest records">
        <h2>Latest records</h2>
        {prs.length === 0 && <p className="muted">No records yet. Beat an earlier best to set one.</p>}
        <ul className="sheet-list">
          {prs.map((p, i) => (
            <li key={i}>
              {nameOf(p.exerciseId)}: best {p.kind === 'weight' ? 'weight' : 'estimated 1RM'} {r1(kgToDisplay(p.value, unit))} {unit}{' '}
              <span className="muted">{p.date}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="chip-row" role="group" aria-label="Time range">
        {RANGES.map((r) => (
          <button key={r.id} type="button" aria-pressed={range === r.id} onClick={() => setRange(r.id)}>
            {r.label}
          </button>
        ))}
      </div>

      <section className="card" aria-label="Range totals">
        <h2>Last {rangeLabel === 'All' ? 'all time' : rangeLabel}</h2>
        <p>
          {inRange.workouts} workouts · {r0(kgToDisplay(inRange.volumeKg, unit))} {unit} lifted · {inRange.records} records
        </p>
      </section>

      <section className="card" aria-label="Training volume">
        <h2>Training volume ({unit})</h2>
        <label>
          Group by
          <select value={by} onChange={(e) => setBy(e.target.value as 'week' | 'month')}>
            <option value="week">Week</option>
            <option value="month">Month</option>
          </select>
        </label>
        {volume.length === 0 ? <p className="muted">No sets in this range.</p> : <BarChart points={volume} label="Training volume" />}
      </section>

      <section className="card" aria-label="Weekly report">
        <h2>Weekly report</h2>
        <p className="muted">Week starting {report.weekStart}</p>
        <ul className="sheet-list">
          <li>Workout days: {report.workouts}</li>
          <li>Sets: {report.sets}</li>
          <li>
            Volume: {r0(kgToDisplay(report.volumeKg, unit))} {unit}
            {change !== null && ` (${change >= 0 ? '+' : ''}${change}% vs last week)`}
          </li>
          <li>Records: {report.records}</li>
          {(report.cardioMinutes > 0 || report.cardioKm > 0) && (
            <li>
              Cardio: {report.cardioMinutes} min, {report.cardioKm} km
            </li>
          )}
        </ul>
      </section>

    </section>
  )
}
