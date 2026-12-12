import { useEffect, useState } from 'react'
import { ROUTINE_TEMPLATES } from '../data/routineTemplates'
import { addReading } from '../db/bodyRepo'
import { addHealth } from '../db/healthRepo'
import type { ReadingKey } from '../lib/bodyParts'
import type { GymDb } from '../db/db'
import PlanBuilderScreen from './PlanBuilderScreen'
import { startProgram } from '../db/programRepo'
import { updateProfile } from '../db/profileRepo'
import type { Profile } from '../db/types'
import { toDateKey } from '../lib/dateKey'
import { displayToCm, displayToKg } from '../lib/units'
import {
  GOALS,
  INJURY_OPTIONS,
  recommendTemplates,
  validHeightCm,
  validWeightKg,
  type Answers,
} from '../lib/wizard'

interface Props {
  db: GymDb
  profile: Profile
  /** Called with the saved profile when the wizard finishes or is skipped. */
  onDone: (profile: Profile) => void
  /** Remember the answers on this phone until the wizard is done or skipped. */
  persist?: boolean
}

const STEPS = ['intro', 'name', 'sex', 'year', 'units', 'body', 'measures', 'goals', 'level', 'days', 'equipment', 'injuries', 'result'] as const
type Step = (typeof STEPS)[number]

const DRAFT = 'gym.wizardDraft'
interface Draft {
  i: number
  a: Answers
  name: string
  year: string
  height: string
  weight: string
  extra?: Record<string, string>
  openM?: { body: boolean; health: boolean }
}
const loadDraft = (): Draft | null => {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) ?? 'null') as Draft | null
    return d && typeof d.i === 'number' && d.a ? d : null
  } catch {
    return null
  }
}

const BODY_FIELDS: { key: ReadingKey; label: string; length: boolean }[] = [
  { key: 'bodyFat', label: 'Body fat (%)', length: false },
  { key: 'waist', label: 'Waist', length: true },
  { key: 'chest', label: 'Chest', length: true },
  { key: 'hip', label: 'Hip', length: true },
]
const HEALTH_FIELDS = [
  { key: 'sugar', label: 'Fasting blood sugar (mg/dL)' },
  { key: 'systolic', label: 'Blood pressure, top number (systolic)' },
  { key: 'diastolic', label: 'Blood pressure, bottom number (diastolic)' },
  { key: 'pulse', label: 'Pulse (beats per minute)' },
]

const toggle = (list: string[] | undefined, id: string): string[] => {
  const l = list ?? []
  return l.includes(id) ? l.filter((x) => x !== id) : [...l, id]
}

/** One question per screen. Skippable at any point and re-runnable from More. */
export default function WizardScreen({ db, profile, onDone: finish, persist = false }: Props) {
  const [draft] = useState(() => (persist ? loadDraft() : null))
  const onDone = (p: Profile) => {
    if (persist) localStorage.removeItem(DRAFT)
    finish(p)
  }
  const [i, setI] = useState(draft?.i ?? 0)
  const [a, setA] = useState<Answers>(draft?.a ?? {
    sex: profile.sex,
    weightUnit: profile.weightUnit,
    lengthUnit: profile.lengthUnit,
    fitnessGoals: profile.fitnessGoals ?? [],
    equipment: profile.equipment ?? [],
    injuries: profile.injuries ?? [],
    level: profile.level,
    daysPerWeek: profile.daysPerWeek,
    birthYear: profile.birthYear,
  })
  const [name, setName] = useState(draft?.name ?? (profile.name && profile.name !== 'Me' ? profile.name : ''))
  const [year, setYear] = useState(draft?.year ?? (profile.birthYear ? String(profile.birthYear) : ''))
  const [height, setHeight] = useState(draft?.height ?? '')
  const [weight, setWeight] = useState(draft?.weight ?? '')
  const [extra, setExtra] = useState<Record<string, string>>(draft?.extra ?? {})
  const [openM, setOpenM] = useState(draft?.openM ?? { body: false, health: false })
  // Keep the answers so a locked screen or a reloaded page resumes where the person was.
  useEffect(() => {
    if (persist) localStorage.setItem(DRAFT, JSON.stringify({ i, a, name, year, height, weight, extra, openM } satisfies Draft))
  }, [persist, i, a, name, year, height, weight, extra, openM])
  const [error, setError] = useState('')
  const step: Step = STEPS[i]
  const options = recommendTemplates(a)
  const [building, setBuilding] = useState(false)
  const [saved, setSaved] = useState<Profile | null>(null)

  const go = (d: 1 | -1) => {
    setError('')
    setI((x) => Math.min(STEPS.length - 1, Math.max(0, x + d)))
  }

  /** Reads the optional measurement and health boxes the person opened; returns an error text when one is not a sensible number. */
  const collect = (): { error?: string; body: [ReadingKey, number][]; health: [Parameters<typeof addHealth>[2], Record<string, number>][] } => {
    const body: [ReadingKey, number][] = []
    const health: [Parameters<typeof addHealth>[2], Record<string, number>][] = []
    const lu = a.lengthUnit ?? 'cm'
    const num = (k: string): number | null | undefined => {
      const t = (extra[k] ?? '').trim()
      if (!t) return null
      const n = Number(t)
      return Number.isFinite(n) && n > 0 ? n : undefined
    }
    if (openM.body) {
      for (const f of BODY_FIELDS) {
        const n = num(f.key)
        if (n === null) continue
        const v = n === undefined ? NaN : f.length ? Math.round(displayToCm(n, lu) * 10) / 10 : n
        if (!(v > 0) || v > (f.length ? 1000 : 100)) return { error: `Enter a realistic number for ${f.label}, or leave it empty.`, body, health }
        body.push([f.key, v])
      }
    }
    if (openM.health) {
      const sugar = num('sugar')
      if (sugar === undefined || (sugar !== null && sugar > 1500)) return { error: 'Enter a realistic blood sugar, or leave it empty.', body, health }
      if (sugar !== null) health.push(['sugarFasting', { mgdl: sugar }])
      const [sy, di, pu] = [num('systolic'), num('diastolic'), num('pulse')]
      if (sy !== null || di !== null || pu !== null) {
        if (!sy || !di || !pu || sy > 300 || di > 200 || pu > 300 || di >= sy) return { error: 'For blood pressure, fill all three boxes with realistic numbers (bottom below top), or leave them empty.', body, health }
        health.push(['bp', { systolic: sy, diastolic: di, pulse: pu }])
      }
    }
    return { body, health }
  }

  const next = () => {
    if (step === 'measures') {
      const c = collect()
      if (c.error) return setError(c.error)
    }
    if (step === 'name') setA({ ...a, name: name.trim() || undefined })
    if (step === 'year' && year.trim()) {
      const y = Number(year)
      if (!Number.isInteger(y) || y < 1920 || y > new Date().getFullYear() - 8) return setError('Enter a four-digit birth year, or leave it empty.')
      setA({ ...a, birthYear: y })
    }
    if (step === 'body') {
      const lu = a.lengthUnit ?? 'cm'
      const wu = a.weightUnit ?? 'kg'
      const next: Answers = { ...a }
      if (height.trim()) {
        const cm = displayToCm(Number(height), lu)
        if (!validHeightCm(cm)) return setError('Enter a realistic height, or leave it empty.')
        next.heightCm = Math.round(cm * 10) / 10
      }
      if (weight.trim()) {
        const kg = displayToKg(Number(weight), wu)
        if (!validWeightKg(kg)) return setError('Enter a realistic weight, or leave it empty.')
        next.weightKg = Math.round(kg * 10) / 10
      }
      setA(next)
    }
    go(1)
  }

  const saveProfile = async (): Promise<Profile> => {
    const p = await updateProfile(db, {
      ...(a.name ? { name: a.name } : {}),
      ...(a.sex ? { sex: a.sex } : {}),
      ...(a.birthYear ? { birthYear: a.birthYear } : {}),
      ...(a.weightUnit ? { weightUnit: a.weightUnit } : {}),
      ...(a.lengthUnit ? { lengthUnit: a.lengthUnit } : {}),
      ...(a.heightCm ? { heightCm: a.heightCm } : {}),
      fitnessGoals: a.fitnessGoals,
      ...(a.level ? { level: a.level } : {}),
      ...(a.daysPerWeek ? { daysPerWeek: a.daysPerWeek, weeklyTarget: a.daysPerWeek } : {}),
      equipment: a.equipment,
      injuries: a.injuries,
      onboarded: true,
    })
    if (a.weightKg) await addReading(db, p.id, 'weight', toDateKey(new Date()), a.weightKg)
    const c = collect()
    const today = toDateKey(new Date())
    if (!c.error) {
      for (const [part, v] of c.body) await addReading(db, p.id, part, today, v)
      for (const [kind, values] of c.health) await addHealth(db, p.id, kind, today, values)
    }
    return p
  }

  /** Saves the answers, then starts the chosen plan (or none). */
  const save = async (templateId?: string) => {
    const p = await saveProfile()
    if (templateId) await startProgram(db, p.id, templateId)
    onDone(p)
  }

  const buildOwn = async () => {
    setSaved(await saveProfile())
    setBuilding(true)
  }

  const skip = async () => onDone(await updateProfile(db, { onboarded: true }))

  const choice = (label: string, on: boolean, onClick: () => void) => (
    <button key={label} type="button" aria-pressed={on} className={on ? 'primary' : undefined} onClick={onClick}>
      {label}
    </button>
  )

  if (building && saved) return <PlanBuilderScreen db={db} profile={saved} onCancel={() => setBuilding(false)} onDone={onDone} />

  return (
    <section className="gym wizard" aria-label="Set-up guide">
      <p className="muted">
        Step {i + 1} of {STEPS.length}
      </p>
      {step === 'intro' && (
        <>
          <h1>Welcome</h1>
          <p>A few quick questions will set up your units and suggest a training plan. Your answers stay on this phone, and you can skip any question.</p>
        </>
      )}
      {step === 'name' && (
        <>
          <h1>Your name</h1>
          <p className="muted">A name or nickname, shown on the Today screen. It stays on this phone.</p>
          <label>
            Name or nickname
            <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          </label>
        </>
      )}
      {step === 'sex' && (
        <>
          <h1>Sex</h1>
          <p className="muted">Used for healthy ranges on the Health screen.</p>
          <div className="chip-row">
            {choice('Male', a.sex === 'male', () => setA({ ...a, sex: 'male' }))}
            {choice('Female', a.sex === 'female', () => setA({ ...a, sex: 'female' }))}
          </div>
        </>
      )}
      {step === 'year' && (
        <>
          <h1>Birth year</h1>
          <p className="muted">Used only to tailor suggestions. It is optional.</p>
          <label>
            Birth year
            <input inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} />
          </label>
        </>
      )}
      {step === 'units' && (
        <>
          <h1>Units</h1>
          <p className="muted">You can change these later in Settings.</p>
          <div className="chip-row" role="group" aria-label="Weight unit">
            {choice('kg', a.weightUnit === 'kg', () => setA({ ...a, weightUnit: 'kg' }))}
            {choice('lb', a.weightUnit === 'lb', () => setA({ ...a, weightUnit: 'lb' }))}
          </div>
          <div className="chip-row" role="group" aria-label="Length unit">
            {choice('cm', a.lengthUnit === 'cm', () => setA({ ...a, lengthUnit: 'cm' }))}
            {choice('in', a.lengthUnit === 'in', () => setA({ ...a, lengthUnit: 'in' }))}
          </div>
        </>
      )}
      {step === 'body' && (
        <>
          <h1>Height and weight</h1>
          <p className="muted">Your weight is saved as your first reading so progress charts have a starting point.</p>
          <label>
            {`Height (${a.lengthUnit ?? 'cm'})`}
            <input inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} />
          </label>
          <label>
            {`Weight (${a.weightUnit ?? 'kg'})`}
            <input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
          </label>
        </>
      )}
      {step === 'measures' && (
        <>
          <h1>Measurements and health</h1>
          <p className="muted">Optional. Add a starting point now, or skip and add them later from Health. Stays on this phone.</p>
          <div className="chip-row">
            {choice('Add body measurements', openM.body, () => setOpenM({ ...openM, body: !openM.body }))}
            {choice('Add health readings', openM.health, () => setOpenM({ ...openM, health: !openM.health }))}
          </div>
          {openM.body &&
            BODY_FIELDS.map((f) => (
              <label key={f.key}>
                {f.length ? `${f.label} (${a.lengthUnit ?? 'cm'})` : f.label}
                <input inputMode="decimal" value={extra[f.key] ?? ''} onChange={(e) => setExtra({ ...extra, [f.key]: e.target.value })} />
              </label>
            ))}
          {openM.health &&
            HEALTH_FIELDS.map((f) => (
              <label key={f.key}>
                {f.label}
                <input inputMode="decimal" value={extra[f.key] ?? ''} onChange={(e) => setExtra({ ...extra, [f.key]: e.target.value })} />
              </label>
            ))}
        </>
      )}
      {step === 'goals' && (
        <>
          <h1>Your goals</h1>
          <p className="muted">Pick all that apply. Tap again to remove one.</p>
          <div className="chip-row">{GOALS.map((g) => choice(g.label, !!a.fitnessGoals?.includes(g.id), () => setA({ ...a, fitnessGoals: toggle(a.fitnessGoals, g.id) })))}</div>
        </>
      )}
      {step === 'level' && (
        <>
          <h1>Experience</h1>
          <p className="muted">Beginners get gentler plans with machines first.</p>
          <div className="chip-row">
            {(['beginner', 'intermediate', 'advanced'] as const).map((l) => choice(l.charAt(0).toUpperCase() + l.slice(1), a.level === l, () => setA({ ...a, level: l })))}
          </div>
        </>
      )}
      {step === 'days' && (
        <>
          <h1>Days per week</h1>
          <p className="muted">This becomes your weekly target for the streak.</p>
          <div className="chip-row">{[2, 3, 4, 5, 6].map((d) => choice(String(d), a.daysPerWeek === d, () => setA({ ...a, daysPerWeek: d })))}</div>
        </>
      )}
      {step === 'equipment' && (
        <>
          <h1>Equipment</h1>
          <p className="muted">Where do you train?</p>
          <div className="chip-row">
            {choice('Full gym', a.equipment?.length === 1 && a.equipment[0] === 'gym', () => setA({ ...a, equipment: ['gym'] }))}
            {choice('Dumbbells at home', a.equipment?.length === 1 && a.equipment[0] === 'home', () => setA({ ...a, equipment: ['home'] }))}
            {choice('Mixed: gym and home', !!a.equipment?.includes('gym') && !!a.equipment?.includes('home'), () => setA({ ...a, equipment: ['gym', 'home'] }))}
          </div>
        </>
      )}
      {step === 'injuries' && (
        <>
          <h1>Injuries</h1>
          <p className="muted">Exercises that may clash with these are flagged. This is general information, not medical advice.</p>
          <div className="chip-row">
            {choice('None', !a.injuries?.length, () => setA({ ...a, injuries: [] }))}
            {INJURY_OPTIONS.map((x) => choice(x.label, !!a.injuries?.includes(x.id), () => setA({ ...a, injuries: toggle(a.injuries, x.id) })))}
          </div>
        </>
      )}
      {step === 'result' && (
        <>
          <h1>Choose your plan</h1>
          <p className="muted">Three plans that fit your answers. Pick one, build your own, or skip for now.</p>
          {options.map((o) => {
            const t = ROUTINE_TEMPLATES.find((x) => x.id === o.templateId)
            if (!t) return null
            return (
              <div key={o.templateId} className="card" aria-label={t.name}>
                <h2>{t.name}</h2>
                <p>{t.description}</p>
                <p className="muted">Why: {o.reason}</p>
                <ul>
                  {t.routines.map((r) => (
                    <li key={r.name}>{r.name}</li>
                  ))}
                </ul>
                <button type="button" className="primary" aria-label={`Choose ${t.name}`} onClick={() => void save(o.templateId)}>
                  Choose this plan
                </button>
              </div>
            )
          })}
          <div className="card">
            <h2>Or do it your way</h2>
            <button type="button" onClick={() => void buildOwn()}>
              Create my own plan
            </button>{' '}
            <button type="button" onClick={() => void save()}>
              Skip, no plan for now
            </button>
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {step !== 'result' && (
        <div>
          {i > 0 && (
            <button type="button" onClick={() => go(-1)}>
              Back
            </button>
          )}
          <button type="button" className="primary" onClick={next}>
            Next
          </button>
          <button type="button" onClick={() => void skip()}>
            Skip set-up
          </button>
        </div>
      )}
    </section>
  )
}
