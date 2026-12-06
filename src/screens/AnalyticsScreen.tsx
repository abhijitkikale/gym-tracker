import { useEffect, useMemo, useState } from 'react'
import BarChart from '../components/BarChart'
import LineChart from '../components/LineChart'
import MuscleFigure from '../components/MuscleFigure'
import type { LibraryExercise } from '../data/libraryTypes'
import type { GymDb } from '../db/db'
import type { CardioEntry, Exercise, Profile, SetEntry } from '../db/types'
import {
  RANGES,
  e1rmSeries,
  latestPRs,
  muscleSets,
  setsCsv,
  tiles,
  volumeSeries,
  weeklyReport,
  type Range,
} from '../lib/analytics'
import { toDateKey } from '../lib/dateKey'
import { loadLibrary } from '../lib/library'
import { muscleLabel } from '../lib/muscles'
import type { OneRmFormula } from '../lib/records'
import { kgToDisplay } from '../lib/units'

const r0 = (n: number) => Math.round(n)
const r1 = (n: number) => Math.round(n * 10) / 10

interface Props {
  db: GymDb
  profile: Profile
  onBack: () => void
  /** Injectable for tests; defaults to the current date. */
  today?: string
}

export default function AnalyticsScreen({ db, profile, onBack, today: todayProp }: Props) {
  const today = todayProp ?? toDateKey(new Date())
  const unit = profile.weightUnit
  const [sets, setSets] = useState<SetEntry[]>([])
  const [cardio, setCardio] = useState<CardioEntry[]>([])
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [lib, setLib] = useState<LibraryExercise[]>([])
  const [loaded, setLoaded] = useState(false)
  const [range, setRange] = useState<Range>('30d')
  const [by, setBy] = useState<'week' | 'month'>('week')
  const [exerciseId, setExerciseId] = useState('')
  const [formula, setFormula] = useState<OneRmFormula>('epley')

  useEffect(() => {
    let cancelled = false
    Promise.all([
      db.sets.where('profileId').equals(profile.id).toArray(),
      db.cardio.where('profileId').equals(profile.id).toArray(),
      db.exercises.toArray(),
      loadLibrary(),
    ])
      .then(([s, c, e, l]) => {
        if (cancelled) return
        setSets(s)
        setCardio(c)
        setExercises(e)
        setLib(l)
        setLoaded(true)
      })
      .catch(() => setLoaded(true))
    return () => {
      cancelled = true
    }
  }, [db, profile.id])

  const nameOf = (id: string) => exercises.find((e) => e.id === id)?.name ?? id
  const trainedExercises = useMemo(() => [...new Set(sets.map((s) => s.exerciseId))].sort((a, b) => nameOf(a).localeCompare(nameOf(b))), [sets, exercises]) // eslint-disable-line react-hooks/exhaustive-deps
  const chosen = exerciseId || trainedExercises[0] || ''

  const life = useMemo(() => tiles(sets, cardio, 'all', today), [sets, cardio, today])
  const inRange = useMemo(() => tiles(sets, cardio, range, today), [sets, cardio, range, today])
  const prs = useMemo(() => latestPRs(sets, 5), [sets])
  const volume = useMemo(
    () => volumeSeries(sets, range, today, by).map((p) => ({ date: p.date, value: r0(kgToDisplay(p.value, unit)) })),
    [sets, range, today, by, unit],
  )
  const e1rm = useMemo(
    () => e1rmSeries(sets, chosen, formula, range, today).map((p) => ({ date: p.date, value: r1(kgToDisplay(p.value, unit)) })),
    [sets, chosen, formula, range, today, unit],
  )
  const muscles = useMemo(() => muscleSets(sets, exercises, lib, range, today), [sets, exercises, lib, range, today])
  const report = useMemo(() => weeklyReport(sets, cardio, today), [sets, cardio, today])
  const topMuscle = Math.max(0, ...Object.values(muscles))
  const heavy = Object.keys(muscles).filter((m) => muscles[m] >= topMuscle / 2)
  const light = Object.keys(muscles).filter((m) => !heavy.includes(m))
  const rangeLabel = RANGES.find((r) => r.id === range)!.label

  const exportCsv = () => {
    const blob = new Blob([setsCsv(sets, exercises)], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `gym-sets-${today}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }

  const change = report.previousVolumeKg > 0 ? Math.round(((report.volumeKg - report.previousVolumeKg) / report.previousVolumeKg) * 100) : null

  return (
    <section className="gym analytics">
      <button type="button" onClick={onBack}>
        Back
      </button>
      <h1>Analytics</h1>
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

      <section className="card" aria-label="Estimated 1RM">
        <h2>Estimated 1RM ({unit})</h2>
        {trainedExercises.length === 0 ? (
          <p className="muted">Log sets to see an estimated 1RM trend.</p>
        ) : (
          <>
            <label>
              Exercise
              <select value={chosen} onChange={(e) => setExerciseId(e.target.value)}>
                {trainedExercises.map((id) => (
                  <option key={id} value={id}>
                    {nameOf(id)}
                  </option>
                ))}
              </select>
            </label>{' '}
            <label>
              Formula
              <select value={formula} onChange={(e) => setFormula(e.target.value as OneRmFormula)}>
                <option value="epley">Epley</option>
                <option value="brzycki">Brzycki</option>
              </select>
            </label>
            {e1rm.length === 0 ? <p className="muted">No sets for this exercise in this range.</p> : <LineChart points={e1rm} label="Estimated 1RM trend" showDates />}
          </>
        )}
      </section>

      <section className="card" aria-label="Muscle tracker">
        <h2>Muscle tracker</h2>
        {Object.keys(muscles).length === 0 ? (
          <p className="muted">No sets in this range.</p>
        ) : (
          <>
            <MuscleFigure primary={heavy} secondary={light} view="both" />
            <ul className="sheet-list">
              {Object.entries(muscles)
                .sort((a, b) => b[1] - a[1])
                .map(([m, n]) => (
                  <li key={m}>
                    {muscleLabel(m)}: {n} sets
                  </li>
                ))}
            </ul>
            <p className="muted">Primary muscles count as one set, secondary as half a set.</p>
          </>
        )}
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

      <button type="button" onClick={exportCsv} disabled={sets.length === 0}>
        Export sets as CSV
      </button>
    </section>
  )
}
