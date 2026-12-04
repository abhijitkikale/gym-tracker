import { useCallback, useEffect, useState } from 'react'
import Icon from '../components/Icon'
import { addFood, deleteFood, getHabits, listFood, setHabits, totalKcal, updateFood } from '../db/dailyRepo'
import type { GymDb } from '../db/db'
import type { FoodEntry, Profile } from '../db/types'
import { sentence } from '../lib/text'
import { parsePositive } from '../lib/validate'

const MAX_KCAL = 10000
const MAX_WATER = 30
const MAX_SLEEP = 24
const MAX_STEPS = 200000
const MEALS: FoodEntry['meal'][] = ['breakfast', 'lunch', 'snack', 'dinner']
const KCAL_ERROR = `Calories must be a whole number from 1 to ${MAX_KCAL}.`

const parseKcal = (s: string): number | null => {
  const n = parsePositive(s, MAX_KCAL)
  return n !== null && Number.isInteger(n) ? n : null
}

/** Parses an optional count: blank clears the value; returns undefined for invalid input. */
function parseOptional(text: string, max: number, whole: boolean): number | null | undefined {
  const t = text.trim()
  if (t === '') return null
  const n = t === '0' ? 0 : parsePositive(t, max)
  if (n === null || (whole && !Number.isInteger(n))) return undefined
  return n
}

interface Props {
  db: GymDb
  profile: Profile
  /** local YYYY-MM-DD */
  date: string
  onBack: () => void
}

/** Edit one past (or current) day: food list plus water, sleep, steps and mood. */
export default function DayEditor({ db, profile, date, onBack }: Props) {
  const pid = profile.id
  const [foods, setFoods] = useState<FoodEntry[]>([])
  const [name, setName] = useState('')
  const [kcal, setKcal] = useState('')
  const [meal, setMeal] = useState<FoodEntry['meal']>('lunch')
  const [foodError, setFoodError] = useState('')

  const [editId, setEditId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editKcal, setEditKcal] = useState('')
  const [editMeal, setEditMeal] = useState<FoodEntry['meal']>('lunch')
  const [editError, setEditError] = useState('')

  const [water, setWater] = useState('')
  const [sleep, setSleep] = useState('')
  const [steps, setSteps] = useState('')
  const [mood, setMood] = useState<number | undefined>()
  const [habitMsg, setHabitMsg] = useState('')
  const [habitError, setHabitError] = useState('')

  const refreshFood = useCallback(async () => setFoods(await listFood(db, pid, date)), [db, pid, date])

  useEffect(() => {
    let cancelled = false
    Promise.all([listFood(db, pid, date), getHabits(db, pid, date)])
      .then(([f, h]) => {
        if (cancelled) return
        setFoods(f)
        setWater(h.waterGlasses !== undefined ? String(h.waterGlasses) : '')
        setSleep(h.sleepHours !== undefined ? String(h.sleepHours) : '')
        setSteps(h.steps !== undefined ? String(h.steps) : '')
        setMood(h.mood)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, pid, date])

  const addEntry = async () => {
    const trimmed = name.trim()
    if (!trimmed) return setFoodError('Enter a food name.')
    const k = parseKcal(kcal)
    if (k === null) return setFoodError(KCAL_ERROR)
    setFoodError('')
    try {
      await addFood(db, pid, date, trimmed, k, meal)
      setName('')
      setKcal('')
      await refreshFood()
    } catch {
      setFoodError('Could not save. Please try again.')
    }
  }

  const startEdit = (f: FoodEntry) => {
    setEditId(f.id)
    setEditName(f.name)
    setEditKcal(String(f.kcal))
    setEditMeal(f.meal)
    setEditError('')
  }

  const saveEdit = async () => {
    if (!editId) return
    const trimmed = editName.trim()
    if (!trimmed) return setEditError('Enter a food name.')
    const k = parseKcal(editKcal)
    if (k === null) return setEditError(KCAL_ERROR)
    setEditError('')
    try {
      await updateFood(db, editId, { name: trimmed, kcal: k, meal: editMeal })
      setEditId(null)
      await refreshFood()
    } catch {
      setEditError('Could not save. Please try again.')
    }
  }

  const removeEntry = async (id: string) => {
    try {
      await deleteFood(db, id)
      if (editId === id) setEditId(null)
      await refreshFood()
    } catch {
      setFoodError('Could not save. Please try again.')
    }
  }

  const saveHabits = async () => {
    setHabitMsg('')
    const w = parseOptional(water, MAX_WATER, true)
    const sl = parseOptional(sleep, MAX_SLEEP, false)
    const st = parseOptional(steps, MAX_STEPS, true)
    if (w === undefined) return setHabitError(`Water must be a whole number from 0 to ${MAX_WATER}.`)
    if (sl === undefined) return setHabitError(`Sleep must be a number from 0 to ${MAX_SLEEP}.`)
    if (st === undefined) return setHabitError(`Steps must be a whole number from 0 to ${MAX_STEPS}.`)
    setHabitError('')
    try {
      await setHabits(db, pid, date, {
        waterGlasses: w ?? undefined,
        sleepHours: sl ?? undefined,
        steps: st ?? undefined,
        mood,
      })
      setHabitMsg('Saved.')
    } catch {
      setHabitError('Could not save. Please try again.')
    }
  }

  return (
    <section className="gym day-editor">
      <button type="button" onClick={onBack}>Back</button>
      <h1>{date}</h1>

      <section className="card" aria-label="Food for this day">
        <h2><Icon name="utensils" size={18} /> Food</h2>
        <p className="muted">{`Total: ${totalKcal(foods)} kcal`}</p>
        <div className="form-grid">
          <label className="wide">
            Food name
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Calories
            <input inputMode="numeric" value={kcal} onChange={(e) => setKcal(e.target.value)} />
          </label>
          <label>
            Meal
            <select value={meal} onChange={(e) => setMeal(e.target.value as FoodEntry['meal'])}>
              {MEALS.map((m) => (
                <option key={m} value={m}>{sentence(m)}</option>
              ))}
            </select>
          </label>
          <button type="button" className="primary" onClick={addEntry}>Add food</button>
          {foodError && <p role="alert" className="error">{foodError}</p>}
        </div>
        {foods.length === 0 && <p className="empty">No food logged for this day.</p>}
        <ul className="item-list">
          {foods.map((f) => (
            <li key={f.id}>
              {editId === f.id ? (
                <div>
                  <label>
                    Edit name
                    <input value={editName} onChange={(e) => setEditName(e.target.value)} />
                  </label>
                  <label>
                    Edit calories
                    <input inputMode="numeric" value={editKcal} onChange={(e) => setEditKcal(e.target.value)} />
                  </label>
                  <label>
                    Edit meal
                    <select value={editMeal} onChange={(e) => setEditMeal(e.target.value as FoodEntry['meal'])}>
                      {MEALS.map((m) => (
                        <option key={m} value={m}>{sentence(m)}</option>
                      ))}
                    </select>
                  </label>
                  <button type="button" className="primary" onClick={saveEdit}>Save</button>
                  <button type="button" onClick={() => setEditId(null)}>Cancel</button>
                  {editError && <p role="alert" className="error">{editError}</p>}
                </div>
              ) : (
                <>
                  <span>{f.name}</span> <span>{`${f.kcal} kcal`}</span> <em>{sentence(f.meal)}</em>{' '}
                  <button type="button" aria-label={`Edit ${f.name}`} onClick={() => startEdit(f)}>Edit</button>
                  <button type="button" aria-label={`Delete ${f.name}`} onClick={() => removeEntry(f.id)}>Delete</button>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="card" aria-label="Habits for this day">
        <h2><Icon name="bolt" size={18} /> Habits</h2>
        <div className="form-grid">
          <label>
            Water (glasses)
            <input inputMode="numeric" value={water} onChange={(e) => setWater(e.target.value)} />
          </label>
          <label>
            Sleep (hours)
            <input inputMode="decimal" value={sleep} onChange={(e) => setSleep(e.target.value)} />
          </label>
          <label className="wide">
            Steps
            <input inputMode="numeric" value={steps} onChange={(e) => setSteps(e.target.value)} />
          </label>
        </div>
        <div role="group" aria-label="Mood" className="mood-row">
          {[1, 2, 3, 4, 5].map((m) => (
            <button
              type="button"
              key={m}
              aria-label={`Mood ${m}`}
              aria-pressed={mood === m}
              className={mood === m ? 'selected' : undefined}
              onClick={() => setMood(mood === m ? undefined : m)}
            >
              {m}
            </button>
          ))}
        </div>
        <button type="button" className="primary" onClick={saveHabits}>Save habits</button>
        {habitError && <p role="alert" className="error">{habitError}</p>}
        {habitMsg && <p role="status">{habitMsg}</p>}
      </section>
    </section>
  )
}
