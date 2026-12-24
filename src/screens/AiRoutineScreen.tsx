import { useState } from 'react'
import WeekdayPicker from '../components/WeekdayPicker'
import type { LibraryExercise } from '../data/libraryTypes'
import type { GymDb } from '../db/db'
import { createProgram } from '../db/programRepo'
import { blankRoutine, guessDayType, saveRoutine } from '../db/routineRepo'
import type { Profile, Routine } from '../db/types'
import { buildPrompt, DAYS, parsePlan, weekOrder, type AiPlan, type Kit } from '../lib/aiRoutine'
import { bests } from '../lib/awards'
import { kgToDisplay } from '../lib/units'

const GOALS = ['Build muscle', 'Get stronger', 'Lose fat', 'General fitness']
const KITS: [Kit, string][] = [['gym', 'Full gym'], ['dumbbells', 'Dumbbells'], ['body', 'No equipment']]

interface Props {
  db: GymDb
  profile: Profile
  lib: LibraryExercise[]
  onBack: () => void
  onSaved: () => void | Promise<void>
}

/** Make a plan with any AI chat: copy our prompt there, paste its answer back here. Nothing is sent by the app. */
export default function AiRoutineScreen({ db, profile, lib, onBack, onSaved }: Props) {
  const [goal, setGoal] = useState(GOALS[0])
  const [minutes, setMinutes] = useState(60)
  const [kit, setKit] = useState<Kit>('gym')
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5])
  const [prompt, setPrompt] = useState('')
  const [note, setNote] = useState('')
  const [answer, setAnswer] = useState('')
  const [plan, setPlan] = useState<AiPlan | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const copy = async () => {
    setError('')
    if (!days.length) return setError('Pick at least one training day.')
    const [sets, readings, exercises] = await Promise.all([
      db.sets.where('profileId').equals(profile.id).toArray(),
      db.bodyReadings.where('profileId').equals(profile.id).toArray(),
      db.exercises.toArray(),
    ])
    const weight = readings.filter((r) => r.part === 'weight').sort((a, b) => (a.date < b.date ? 1 : -1))[0]
    const unit = profile.weightUnit
    const text = buildPrompt(
      {
        sex: profile.sex,
        age: profile.birthYear ? new Date().getFullYear() - profile.birthYear : undefined,
        heightCm: profile.heightCm,
        weightKg: weight?.value,
        level: profile.level,
        injuries: profile.injuries,
        goal: profile.goalText ? `${goal}. ${profile.goalText}` : goal,
        minutes,
        weekdays: days,
        kit,
        unit,
        bests: bests(sets, exercises).slice(0, 20).map((b) => `${b.name}: ${Math.round(kgToDisplay(b.weightKg, unit) * 10) / 10} ${unit} x ${b.reps}`),
      },
      lib,
    )
    setPrompt(text)
    try {
      await navigator.clipboard.writeText(text)
      setNote('Copied. Now open your AI chat, paste it and send.')
    } catch {
      setNote('Could not copy by itself. Hold on the text below, choose Select all, then Copy.')
    }
  }

  const check = () => {
    setError('')
    setPlan(null)
    try {
      setPlan(parsePlan(answer, lib))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read that.')
    }
  }

  const save = async () => {
    if (!plan || saving) return
    setSaving(true)
    try {
      const saved: Routine[] = []
      for (const r of plan.routines) {
        const routine = { ...blankRoutine(profile.id, r.name), dayType: guessDayType(r.name), items: r.exercises.map((e) => e.item) }
        saved.push(await saveRoutine(db, routine))
      }
      const { weekdays, order } = weekOrder(plan)
      await createProgram(db, profile.id, plan.name, plan.weeks, order.map((i) => saved[i]), { weekdays })
      await onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the plan.')
      setSaving(false)
    }
  }

  return (
    <section className="gym ai-routine" aria-label="Plan with AI">
      <button type="button" onClick={onBack}>
        Back
      </button>
      <h1>Plan with AI</h1>
      <div className="card">
        <h2>1. Copy the prompt</h2>
        <label>
          Goal
          <select value={goal} onChange={(e) => setGoal(e.target.value)}>
            {GOALS.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        <label>
          Minutes per session
          <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {[30, 45, 60, 75, 90].map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </label>
        <label>
          Equipment
          <select value={kit} onChange={(e) => setKit(e.target.value as Kit)}>
            {KITS.map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>
        </label>
        <WeekdayPicker value={days} onChange={setDays} />
        <button type="button" className="primary" onClick={() => void copy()} disabled={!lib.length}>
          Copy prompt
        </button>
        <p className="muted">It includes your sex, age, height, weight, injuries and best lifts, not your name. You choose which AI sees it.</p>
        {note && <p role="status">{note}</p>}
        {prompt && <textarea aria-label="Prompt" readOnly rows={5} value={prompt} />}
      </div>
      <div className="card">
        <h2>2. Paste the answer</h2>
        <textarea aria-label="AI answer" rows={6} value={answer} placeholder="Paste the whole reply here" onChange={(e) => setAnswer(e.target.value)} />
        <button type="button" className="primary" onClick={check} disabled={!answer.trim()}>
          Check it
        </button>
        {error && <p role="alert">{error}</p>}
      </div>
      {plan && (
        <div className="card">
          <h2>3. {plan.name} · {plan.weeks} weeks</h2>
          {plan.routines.map((r, i) => (
            <div key={`${r.name}-${i}`}>
              <h3>
                {r.name} <span className="muted">{r.days.map((d) => DAYS[d].slice(0, 3)).join(', ')}</span>
              </h3>
              <ul className="sheet-list">
                {r.exercises.map((e, k) => (
                  <li key={k}>
                    {e.item.name} <span className="muted">{e.item.note?.endsWith('min') ? e.item.note : `${e.item.sets} x ${e.item.repsMin === e.item.repsMax ? e.item.repsMin : `${e.item.repsMin}-${e.item.repsMax}`}`}</span>
                    {!e.match && <span className="muted"> (not in the app's list)</span>}
                    {e.match && e.match.name.toLowerCase() !== e.asked.toLowerCase() && <span className="muted"> (AI wrote: {e.asked})</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <button type="button" className="primary" onClick={() => void save()} disabled={saving}>
            Save and start this plan
          </button>
        </div>
      )}
    </section>
  )
}
