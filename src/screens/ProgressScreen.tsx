import AnalyticsScreen from './AnalyticsScreen'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { PhotoHead, PhotoSlice } from '../components/Photo'
import { photos } from '../assets/photos'
import BarChart from '../components/BarChart'
import Icon from '../components/Icon'
import LineChart from '../components/LineChart'
import { listFoodRange, listHabitsRange } from '../db/dailyRepo'
import type { GymDb } from '../db/db'
import { hasSampleData } from '../db/sampleData'
import { listExercises } from '../db/exerciseRepo'
import type { CardioEntry, Exercise, FoodEntry, HabitDay, Profile, SetEntry } from '../db/types'
import { cardioForExercise, lastTrainedExerciseId, setsForExercise } from '../db/workoutRepo'
import { toDateKey } from '../lib/dateKey'
import { GROUP_OPTIONS, type GroupFilter } from '../lib/groups'
import { addDays, bestSet, lastDays, prDate, sinceDate, toCardioSessions, toSessions } from '../lib/progress'
import { kgToDisplay } from '../lib/units'
import DayEditor from './DayEditor'
import MuscleProgress from './MuscleProgress'
import WalkHistory from './WalkHistory'

type Segment = 'muscles' | 'exercises' | 'daily' | 'walks' | 'body' | 'totals'
type RangeKey = '30' | '90' | 'all'
type Metric = 'top' | 'e1rm' | 'volume'
type CardioMetric = 'minutes' | 'km'

interface Props {
  db: GymDb
  profile: Profile
  /** Only when opened as its own page. */
  onBack?: () => void
  onOpenGym?: (date: string) => void
  onOpenBody?: () => void
  onOpenHealth?: () => void
  onOpenSettings?: () => void
}

const SEGMENTS: { key: Segment; label: string }[] = [
  { key: 'muscles', label: 'Muscles' },
  { key: 'exercises', label: 'Exercises' },
  { key: 'daily', label: 'Daily' },
  { key: 'walks', label: 'Walks' },
  { key: 'body', label: 'Body' },
  { key: 'totals', label: 'Totals' },
]

function Seg<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { key: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="seg">
      {options.map((o) => (
        <button type="button" key={o.key} aria-pressed={value === o.key} onClick={() => onChange(o.key)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

const round1 = (n: number) => Math.round(n * 10) / 10

export default function ProgressScreen({ db, profile, onBack, onOpenGym, onOpenBody, onOpenHealth, onOpenSettings }: Props) {
  const [segment, setSegment] = useState<Segment>('muscles')
  const [sampleOn, setSampleOn] = useState(false)
  useEffect(() => {
    let on = true
    hasSampleData(db, profile.id).then((v) => on && setSampleOn(v)).catch(() => {})
    return () => {
      on = false
    }
  }, [db, profile.id])
  const [editDate, setEditDate] = useState<string | null>(null)
  if (editDate) {
    return <DayEditor db={db} profile={profile} date={editDate} onBack={() => setEditDate(null)} />
  }
  return (
    <section className="gym progress">
      {onBack ? (
        <>
          <button type="button" onClick={onBack}>Back</button>
          <PhotoHead src={photos.bannerRack}>
            <h1>Progress</h1>
          </PhotoHead>
        </>
      ) : (
        <h1>Progress</h1>
      )}
      {sampleOn && (
        <p className="muted hint">
          Sample data is on.{' '}
          {onOpenSettings && (
            <button type="button" className="text-link" onClick={onOpenSettings}>
              Manage in Settings
            </button>
          )}
        </p>
      )}
      <Seg label="Progress section" value={segment} options={SEGMENTS} onChange={setSegment} />
      {segment === 'muscles' && <MuscleProgress db={db} profile={profile} />}
      {segment === 'exercises' && <ExerciseProgress db={db} profile={profile} onOpenGym={onOpenGym} />}
      {segment === 'daily' && <DailyProgress db={db} profile={profile} onEdit={setEditDate} />}
      {segment === 'walks' && <WalkHistory db={db} profile={profile} />}
      {segment === 'totals' && <AnalyticsScreen db={db} profile={profile} />}
      {segment === 'body' && (
        <div className="progress-body">
          <button type="button" className="card link-card photo-link" style={{ backgroundImage: `url(${photos.abs})` }} onClick={onOpenBody}>
            <span>
              <strong>Body sizes</strong>
              <em>Weight, body fat and measurements with goals</em>
            </span>
          </button>
          <button type="button" className="card link-card photo-link" style={{ backgroundImage: `url(${photos.bands})` }} onClick={onOpenHealth}>
            <span>
              <strong>Health</strong>
              <em>Blood sugar, blood pressure and cholesterol</em>
            </span>
          </button>
        </div>
      )}
    </section>
  )
}

function ExerciseProgress({
  db,
  profile,
  onOpenGym,
}: {
  db: GymDb
  profile: Profile
  onOpenGym?: (date: string) => void
}) {
  const unit = profile.weightUnit
  const kg = (v: number) => kgToDisplay(v, unit)
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [loaded, setLoaded] = useState(false)
  const [group, setGroup] = useState<GroupFilter>('all')
  const [exerciseId, setExerciseId] = useState('')
  const [range, setRange] = useState<RangeKey>('90')
  const [metric, setMetric] = useState<Metric>('top')
  const [cardioMetric, setCardioMetric] = useState<CardioMetric>('minutes')
  const [sets, setSets] = useState<SetEntry[]>([])
  const [cardio, setCardio] = useState<CardioEntry[]>([])

  useEffect(() => {
    let cancelled = false
    Promise.all([listExercises(db), lastTrainedExerciseId(db, profile.id)])
      .then(([list, last]) => {
        if (cancelled) return
        setExercises(list)
        const found = list.find((e) => e.id === last)
        if (found) {
          setExerciseId(found.id)
          setGroup(found.group)
        }
        setLoaded(true)
      })
      .catch(() => setLoaded(true))
    return () => {
      cancelled = true
    }
  }, [db, profile.id])

  const exercise = exercises.find((e) => e.id === exerciseId)
  const isCardio = exercise?.group === 'cardio'

  useEffect(() => {
    let cancelled = false
    if (!exercise) {
      setSets([])
      setCardio([])
      return
    }
    const job = isCardio
      ? cardioForExercise(db, profile.id, exercise.id).then((c) => !cancelled && setCardio(c))
      : setsForExercise(db, profile.id, exercise.id).then((s) => !cancelled && setSets(s))
    job.catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, profile.id, exercise, isCardio])

  const shown = useMemo(
    () => (group === 'all' ? exercises : exercises.filter((e) => e.group === group)),
    [exercises, group],
  )

  const changeGroup = (g: GroupFilter) => {
    setGroup(g)
    if (exercise && g !== 'all' && exercise.group !== g) setExerciseId('')
  }
  const pick = (id: string) => {
    const e = exercises.find((x) => x.id === id)
    if (e && group !== 'all' && e.group !== group) setGroup(e.group)
    setExerciseId(id)
  }

  const since = range === 'all' ? null : addDays(toDateKey(new Date()), -Number(range))
  const allSessions = useMemo(() => toSessions(sets), [sets])
  const sessions = sinceDate(allSessions, since)
  const best = bestSet(sets)
  const pr = prDate(allSessions)
  const cardioSessions = sinceDate(toCardioSessions(cardio), since)

  const e1rmFirst = sessions[0]?.e1rmKg
  const e1rmLast = sessions[sessions.length - 1]?.e1rmKg
  const bestE1rm = allSessions.length ? Math.max(...allSessions.map((s) => s.e1rmKg)) : 0

  const points = sessions.map((s) => ({
    date: s.date,
    value: kg(metric === 'top' ? s.topKg : metric === 'e1rm' ? s.e1rmKg : s.volumeKg),
  }))
  const metricName = metric === 'top' ? 'Top set weight' : metric === 'e1rm' ? 'Estimated 1RM' : 'Total volume'
  const cardioPoints = cardioSessions.map((s) => ({ date: s.date, value: round1(s[cardioMetric]) }))

  const open = useCallback((d: string) => onOpenGym?.(d), [onOpenGym])

  const hasData = isCardio ? cardio.length > 0 : sets.length > 0

  return (
    <div className="progress-ex">
      <div className="card">
        <label className="wide">
          Muscle group
          <select value={group} onChange={(e) => changeGroup(e.target.value as GroupFilter)}>
            {GROUP_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        <label className="wide">
          Exercise
          <select value={exerciseId} onChange={(e) => pick(e.target.value)}>
            <option value="">Choose…</option>
            {shown.map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
        </label>
      </div>

      {!exercise && loaded && (
        <div className="card art-empty">
          <PhotoSlice src={photos.kettlebell} />
          <p className="empty">Choose an exercise to see your progress.</p>
        </div>
      )}

      {exercise && (
        <>
          <Seg
            label="Range"
            value={range}
            options={[
              { key: '30', label: '30 days' },
              { key: '90', label: '90 days' },
              { key: 'all', label: 'All' },
            ]}
            onChange={setRange}
          />

          {!hasData && (
            <div className="card art-empty">
              <PhotoSlice src={photos.dbpress} />
              <p className="empty">
                {isCardio ? 'No cardio logged for this exercise yet.' : 'No sets logged for this exercise yet.'}
              </p>
            </div>
          )}

          {hasData && !isCardio && best && (
            <>
              <div className="stat-grid">
                <div className="stat">
                  <em>Best set</em>
                  <strong>{`${kg(best.weightKg)} ${unit} × ${best.reps}`}</strong>
                </div>
                <div className="stat">
                  <em>Estimated 1RM</em>
                  <strong>{`${kg(bestE1rm)} ${unit}`}</strong>
                </div>
                <div className="stat">
                  <em>Personal record</em>
                  <strong>{pr}</strong>
                </div>
                <div className="stat">
                  <em>1RM trend</em>
                  <strong>
                    {sessions.length > 1 && e1rmFirst !== undefined && e1rmLast !== undefined
                      ? `${e1rmLast >= e1rmFirst ? '+' : '-'}${Math.abs(kg(e1rmLast) - kg(e1rmFirst)).toFixed(1)} ${unit}`
                      : 'Not enough data'}
                  </strong>
                </div>
              </div>

              <div className="card">
                <h2><Icon name="bolt" size={18} /> {metricName}</h2>
                <Seg
                  label="Chart metric"
                  value={metric}
                  options={[
                    { key: 'top', label: 'Top set' },
                    { key: 'e1rm', label: 'Est. 1RM' },
                    { key: 'volume', label: 'Volume' },
                  ]}
                  onChange={setMetric}
                />
                {points.length === 0 ? (
                  <p className="empty">No sessions in this range.</p>
                ) : (
                  <LineChart points={points} label={`${metricName} chart`} showDates />
                )}
                <p className="muted hint">{`${metricName} in ${unit}, one point per workout.`}</p>
              </div>

              <div className="card">
                <h2><Icon name="calendar" size={18} /> Sessions</h2>
                <ul className="item-list session-list">
                  {[...sessions].reverse().map((s) => (
                    <li key={s.date}>
                      <button type="button" className="date-link" onClick={() => open(s.date)}>{s.date}</button>
                      {s.date === pr && <span className="pr-badge">PR</span>}
                      <span className="session-sets">
                        {s.sets.map((x) => `${kg(x.weightKg)} ${unit} × ${x.reps}`).join(', ')}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {hasData && isCardio && (
            <div className="card">
              <h2><Icon name="run" size={18} /> Cardio</h2>
              <Seg
                label="Cardio metric"
                value={cardioMetric}
                options={[
                  { key: 'minutes', label: 'Minutes' },
                  { key: 'km', label: 'Km' },
                ]}
                onChange={setCardioMetric}
              />
              {cardioPoints.length === 0 ? (
                <p className="empty">No sessions in this range.</p>
              ) : (
                <LineChart points={cardioPoints} label={`Cardio ${cardioMetric} chart`} showDates />
              )}
              <ul className="item-list session-list">
                {[...cardioSessions].reverse().map((s) => (
                  <li key={s.date}>
                    <button type="button" className="date-link" onClick={() => open(s.date)}>{s.date}</button>
                    <span className="session-sets">
                      {[s.minutes ? `${round1(s.minutes)} min` : '', s.km ? `${round1(s.km)} km` : ''].filter(Boolean).join(', ')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  )
}

interface DayRow {
  date: string
  kcal: number
  water?: number
  sleep?: number
  steps?: number
  mood?: number
}

function DailyProgress({ db, profile, onEdit }: { db: GymDb; profile: Profile; onEdit: (d: string) => void }) {
  const [days, setDays] = useState<'7' | '30'>('7')
  const [food, setFood] = useState<FoodEntry[]>([])
  const [habits, setHabits] = useState<HabitDay[]>([])
  const g = profile.goals
  const today = toDateKey(new Date())
  const keys = useMemo(() => lastDays(today, Number(days)), [today, days])

  useEffect(() => {
    let cancelled = false
    Promise.all([
      listFoodRange(db, profile.id, keys[0], keys[keys.length - 1]),
      listHabitsRange(db, profile.id, keys[0], keys[keys.length - 1]),
    ])
      .then(([f, h]) => {
        if (cancelled) return
        setFood(f)
        setHabits(h)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, profile.id, keys])

  const rows: DayRow[] = keys.map((date) => {
    const h = habits.find((x) => x.date === date)
    return {
      date,
      kcal: food.filter((f) => f.date === date).reduce((s, f) => s + f.kcal, 0),
      water: h?.waterGlasses,
      sleep: h?.sleepHours,
      steps: h?.steps,
      mood: h?.mood,
    }
  })
  const anyData = rows.some((r) => r.kcal || r.water || r.sleep || r.steps || r.mood)

  const charts: { label: string; unit: string; get: (r: DayRow) => number | undefined; goal?: number }[] = [
    { label: 'Calories', unit: 'kcal', get: (r) => r.kcal, goal: g.kcal },
    { label: 'Water', unit: 'glasses', get: (r) => r.water, goal: g.waterGlasses },
    { label: 'Sleep', unit: 'hours', get: (r) => r.sleep, goal: g.sleepHours },
    { label: 'Steps', unit: 'steps', get: (r) => r.steps, goal: g.steps },
    { label: 'Mood', unit: 'of 5', get: (r) => r.mood },
  ]

  const summary = (r: DayRow): string => {
    const parts = [
      r.kcal ? `${r.kcal} kcal` : '',
      r.water !== undefined ? `${r.water} glasses` : '',
      r.sleep !== undefined ? `${r.sleep} h sleep` : '',
      r.steps !== undefined ? `${r.steps} steps` : '',
      r.mood !== undefined ? `mood ${r.mood}` : '',
    ].filter(Boolean)
    return parts.length ? parts.join(' · ') : 'Nothing logged'
  }

  return (
    <div className="progress-daily">
      <Seg
        label="Days"
        value={days}
        options={[
          { key: '7', label: '7 days' },
          { key: '30', label: '30 days' },
        ]}
        onChange={setDays}
      />
      {!anyData && (
        <div className="card art-empty">
          <PhotoSlice src={photos.ropes} />
          <p className="empty">Nothing logged in this period yet. Food and habits you add on Today show up here.</p>
        </div>
      )}
      {charts.map((c) => {
        const vals = rows.map((r) => c.get(r)).filter((v): v is number => v !== undefined && v > 0)
        const avg = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : 0
        return (
          <div className="card" key={c.label}>
            <h2>{c.label}</h2>
            <BarChart
              label={`${c.label} chart`}
              goal={c.goal}
              points={rows.map((r) => ({ date: r.date, value: c.get(r) ?? 0 }))}
            />
            <p className="muted hint">
              {vals.length ? `Average ${avg} ${c.unit} on ${vals.length} logged days.` : 'No data in this period.'}
              {c.goal ? ` Goal ${c.goal}.` : ''}
            </p>
          </div>
        )
      })}
      <div className="card">
        <h2><Icon name="calendar" size={18} /> Days</h2>
        <p className="muted hint">Tap a day to correct it.</p>
        <ul className="item-list session-list">
          {[...rows].reverse().map((r) => (
            <li key={r.date}>
              <button type="button" className="date-link" onClick={() => onEdit(r.date)}>{r.date}</button>
              <span className="session-sets">{summary(r)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
