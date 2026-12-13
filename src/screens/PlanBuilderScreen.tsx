import { useEffect, useState } from 'react'
import RoutineItemsEditor from '../components/RoutineItemsEditor'
import type { LibraryExercise } from '../data/libraryTypes'
import type { GymDb } from '../db/db'
import { updateProfile } from '../db/profileRepo'
import { createProgram } from '../db/programRepo'
import { blankRoutine, saveRoutine } from '../db/routineRepo'
import type { Profile, RoutineItem } from '../db/types'
import { DAY_TYPES, dayTypeLabel } from '../lib/dayTypes'
import { loadLibrary } from '../lib/library'
import { toDateKey } from '../lib/dateKey'
import { clearDraft, usePersisted } from '../lib/persist'

interface Props {
  db: GymDb
  profile: Profile
  onCancel: () => void
  /** Called with the saved profile once the plan is created. */
  onDone: (profile: Profile) => void
}

interface Day {
  dayType: string
  items: RoutineItem[]
}

const DEFAULT_TYPES = ['push', 'pull', 'legs', 'upper', 'lower', 'cardio', 'full']

/** Step by step: plan name, weeks, days per week, the type of each day, then the exercises for each day. */
export default function PlanBuilderScreen({ db, profile, onCancel, onDone }: Props) {
  const [step, setStep] = usePersisted('plan.step', 0) // 0 basics, 1 day types, 2..n+1 each day's exercises
  const [name, setName] = usePersisted('plan.name', profile.planName ?? '')
  const [weeks, setWeeks] = usePersisted('plan.weeks', 8)
  const [perWeek, setPerWeek] = usePersisted('plan.perWeek', profile.daysPerWeek && profile.daysPerWeek >= 1 && profile.daysPerWeek <= 7 ? profile.daysPerWeek : 3)
  const [startDate, setStartDate] = usePersisted('plan.startDate', toDateKey(new Date()))
  const [trainer, setTrainer] = usePersisted('plan.trainer', '')
  const [days, setDays] = usePersisted<Day[]>('plan.days', [])
  const [lib, setLib] = useState<LibraryExercise[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let on = true
    loadLibrary().then((l) => on && setLib(l))
    return () => {
      on = false
    }
  }, [])

  const lastStep = days.length + 1
  const dayStep = step - 2
  const label = (d: Day, i: number) => dayTypeLabel(d.dayType) || `Day ${i + 1}`

  const next = () => {
    setError('')
    if (step === 0) {
      if (!name.trim()) return setError('Give your plan a name first.')
      setDays((cur) => Array.from({ length: perWeek }, (_, i) => cur[i] ?? { dayType: DEFAULT_TYPES[i % DEFAULT_TYPES.length], items: [] }))
    }
    if (step >= 2 && days[dayStep].items.length === 0) return setError(`Add at least one exercise to ${label(days[dayStep], dayStep)}.`)
    if (step === lastStep) return void save()
    setStep(step + 1)
  }

  const save = async () => {
    setBusy(true)
    try {
      const planName = name.trim()
      const saved = []
      const used: Record<string, number> = {}
      for (const [i, d] of days.entries()) {
        const base = label(d, i)
        used[base] = (used[base] ?? 0) + 1
        const dayName = days.filter((x, k) => label(x, k) === base).length > 1 ? `${base} ${used[base]}` : base
        saved.push(await saveRoutine(db, { ...blankRoutine(profile.id, `${planName}: ${dayName}`), dayType: d.dayType, items: d.items }))
      }
      await createProgram(db, profile.id, planName, weeks, saved, { startDate: startDate || undefined, trainer })
      for (const k of ['step', 'name', 'weeks', 'perWeek', 'days', 'startDate', 'trainer']) clearDraft(`plan.${k}`)
      onDone(await updateProfile(db, { planName, daysPerWeek: perWeek, weeklyTarget: perWeek }))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the plan.')
      setBusy(false)
    }
  }

  return (
    <section className="gym plan-builder" aria-label="Create your own plan">
      <p className="muted">
        Step {step + 1} of {(days.length || perWeek) + 2}
      </p>
      {step === 0 && (
        <>
          <h1>Create your plan</h1>
          <p className="muted">Start with a name, how long it runs and how many days you train each week.</p>
          <label className="wide">
            Plan name
            <input value={name} maxLength={60} placeholder="For example: Summer plan" onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="wide">
            Plan length (weeks)
            <select value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>
              {[2, 4, 6, 8, 10, 12, 16].map((w) => (
                <option key={w} value={w}>
                  {w} weeks
                </option>
              ))}
            </select>
          </label>
          <label className="wide">
            Training days per week
            <select value={perWeek} onChange={(e) => setPerWeek(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <option key={d} value={d}>
                  {d} {d === 1 ? 'day' : 'days'}
                </option>
              ))}
            </select>
          </label>
          <label className="wide">
            Start date
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </label>
          <label className="wide">
            Trainer name (optional)
            <input value={trainer} maxLength={60} placeholder="For example: Rahul" onChange={(e) => setTrainer(e.target.value)} />
          </label>
        </>
      )}
      {step === 1 && (
        <>
          <h1>What is each day?</h1>
          <p className="muted">Pick the type of workout for each day of your week.</p>
          {days.map((d, i) => (
            <label key={i} className="wide">
              {`Day ${i + 1}`}
              <select value={d.dayType} onChange={(e) => setDays(days.map((x, k) => (k === i ? { ...x, dayType: e.target.value } : x)))}>
                {DAY_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </>
      )}
      {step >= 2 && step <= lastStep && days[dayStep] && (
        <>
          <h1>{`Day ${dayStep + 1}: ${label(days[dayStep], dayStep)}`}</h1>
          <p className="muted">Add the exercises for this day. Set the sets and the minimum and maximum reps for each.</p>
          <RoutineItemsEditor db={db} items={days[dayStep].items} dayType={days[dayStep].dayType} lib={lib} onChange={(items) => setDays(days.map((x, k) => (k === dayStep ? { ...x, items } : x)))} />
        </>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div>
        <button type="button" onClick={() => {
            if (step === 0) {
              for (const k of ['step', 'name', 'weeks', 'perWeek', 'days', 'startDate', 'trainer']) clearDraft(`plan.${k}`)
              onCancel()
            } else setStep(step - 1)
          }}>
          {step === 0 ? 'Cancel' : 'Back'}
        </button>{' '}
        <button type="button" className="primary" onClick={next} disabled={busy}>
          {step === lastStep ? 'Save plan' : 'Next'}
        </button>
      </div>
    </section>
  )
}
