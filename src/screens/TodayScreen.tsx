import { loadActive } from '../lib/walkTracker'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import InstallCard from '../components/InstallCard'
import bannerUrl from '../assets/brand/fitvyn-banner-trim.jpg'
import { photoOfDay, PhotoSlice } from '../components/Photo'
import Icon from '../components/Icon'
import Ring from '../components/Ring'
import ReminderCard from '../components/ReminderCard'
import TrainCard from '../components/TrainCard'
import Achievements, { NewMedals } from '../components/Achievements'
import ThisWeek from '../components/ThisWeek'
import type { GymOpen } from '../lib/gymOpen'
import WeightCard from '../components/WeightCard'
import {
  addFood,
  deleteFood,
  getHabits,
  listFood,
  mealForTime,
  repeatSuggestions,
  setHabits,
  totalKcal,
  updateFood,
} from '../db/dailyRepo'
import type { GymDb } from '../db/db'
import type { FoodEntry, HabitDay, Profile } from '../db/types'
import { daysWithWorkouts } from '../db/workoutRepo'
import { toDateKey } from '../lib/dateKey'
import { sentence } from '../lib/text'
import { parsePositive } from '../lib/validate'
import VoiceSheet from '../components/VoiceSheet'
import { createWebSpeechEngine, isInsecureOrigin, voiceBlockedMessage, type SpeechEngine } from '../voice/speech'
import { useVoiceCapture } from '../voice/useVoiceCapture'
import { greeting } from '../lib/motivation'
import { usePersisted } from '../lib/persist'

const MAX_KCAL = 10000
const MAX_WATER = 30
const MAX_SLEEP = 24
const MAX_STEPS = 200000
const MEALS: FoodEntry['meal'][] = ['breakfast', 'lunch', 'snack', 'dinner']
const KCAL_ERROR = `Calories must be a whole number from 1 to ${MAX_KCAL}.`

interface Props {
  /** Opens the help sheet; the ? button sits under the banner. */
  onHelp?: () => void
  db: GymDb
  profile: Profile
  onOpenGym: (date: string, opts?: GymOpen) => void
  onOpenProgress?: () => void
  onOpenRoutines?: () => void
  onOpenWalk?: () => void
  /** Injectable for tests; defaults to the Web Speech engine. */
  engine?: SpeechEngine
}

function parseKcal(input: string): number | null {
  const n = parsePositive(input, MAX_KCAL)
  return n !== null && Number.isInteger(n) ? n : null
}

export default function TodayScreen({ db, profile, onHelp, onOpenGym, onOpenProgress, onOpenRoutines, onOpenWalk, engine }: Props) {
  /** The day currently loaded; actions always re-read the clock themselves. */
  const [dayKey, setDayKey] = useState(() => toDateKey(new Date()))
  const speech = useMemo(() => engine ?? createWebSpeechEngine(), [engine])
  const micAvailable = speech.isAvailable()
  const voice = useVoiceCapture(speech, profile.voiceLang)
  const pid = profile.id

  const [foods, setFoods] = useState<FoodEntry[]>([])
  const [suggestions, setSuggestions] = useState<FoodEntry[]>([])
  const [habits, setHabitsState] = useState<HabitDay | null>(null)
  /** Latest habit values, so rapid taps build on each other before the write returns. */
  const habitsRef = useRef<HabitDay | null>(null)

  const [name, setName] = usePersisted('today.foodName', '')
  const [kcal, setKcal] = usePersisted('today.foodKcal', '')
  const [meal, setMeal] = useState<FoodEntry['meal']>(() => mealForTime(new Date()))
  const [foodError, setFoodError] = useState<string | null>(null)

  const [editId, setEditId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editKcal, setEditKcal] = useState('')
  const [editMeal, setEditMeal] = useState<FoodEntry['meal']>('lunch')
  const [editError, setEditError] = useState<string | null>(null)

  const [workedOut, setWorkedOut] = useState(false)
  const [stepsText, setStepsText] = usePersisted('today.steps', '')
  const [habitError, setHabitError] = useState<string | null>(null)

  /** Reads the clock now and, if the day rolled over, switches the screen to the new day. */
  const currentDay = (): string => {
    const key = toDateKey(new Date())
    setDayKey(key)
    return key
  }

  const refreshFood = useCallback(
    async (key: string) => {
      const [f, s] = await Promise.all([listFood(db, pid, key), repeatSuggestions(db, pid)])
      setFoods(f)
      setSuggestions(s)
    },
    [db, pid],
  )

  useEffect(() => {
    const check = () => setDayKey(toDateKey(new Date()))
    const onVisible = () => {
      if (document.visibilityState === 'visible') check()
    }
    const timer = setInterval(check, 60_000)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    habitsRef.current = null
    Promise.all([listFood(db, pid, dayKey), repeatSuggestions(db, pid), getHabits(db, pid, dayKey)])
      .then(([f, s, h]) => {
        if (cancelled) return
        setFoods(f)
        setSuggestions(s)
        habitsRef.current = h
        setHabitsState(h)
        setStepsText(h.steps !== undefined ? String(h.steps) : '')
      })
      .catch(() => {})
    const [y, m, d] = dayKey.split('-').map(Number)
    daysWithWorkouts(db, pid, y, m)
      .then((days) => {
        if (!cancelled) setWorkedOut(days.has(d))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, pid, dayKey])

  const guard = async (fn: () => Promise<void>, setErr: (m: string | null) => void) => {
    try {
      await fn()
    } catch {
      setErr('Could not save. Please try again.')
    }
  }

  const submitFood = async () => {
    const trimmed = name.trim()
    if (!trimmed) return setFoodError('Enter a food name.')
    const k = parseKcal(kcal)
    if (k === null) return setFoodError(KCAL_ERROR)
    setFoodError(null)
    const key = currentDay()
    await guard(async () => {
      await addFood(db, pid, key, trimmed, k, meal)
      setName('')
      setKcal('')
      await refreshFood(key)
    }, setFoodError)
  }

  const repeat = async (s: FoodEntry) => {
    setFoodError(null)
    const key = currentDay()
    await guard(async () => {
      await addFood(db, pid, key, s.name, s.kcal, mealForTime(new Date()))
      await refreshFood(key)
    }, setFoodError)
  }

  const speakName = async () => {
    setFoodError(null)
    const text = await voice.listen()
    if (text === null) return
    if (!text.trim()) return voice.reject(text, "I couldn't hear a name. Try again, or type instead.")
    setName(text.trim())
    voice.close()
  }

  const startEdit = (f: FoodEntry) => {
    setEditId(f.id)
    setEditName(f.name)
    setEditKcal(String(f.kcal))
    setEditMeal(f.meal)
    setEditError(null)
  }

  const saveEdit = async () => {
    if (!editId) return
    const trimmed = editName.trim()
    if (!trimmed) return setEditError('Enter a food name.')
    const k = parseKcal(editKcal)
    if (k === null) return setEditError(KCAL_ERROR)
    setEditError(null)
    await guard(async () => {
      await updateFood(db, editId, { name: trimmed, kcal: k, meal: editMeal })
      setEditId(null)
      await refreshFood(currentDay())
    }, setEditError)
  }

  const removeFood = async (id: string) => {
    await guard(async () => {
      await deleteFood(db, id)
      if (editId === id) setEditId(null)
      await refreshFood(currentDay())
    }, setFoodError)
  }

  /** Latest habit values for the current day only (never yesterday's). */
  const latestHabits = (): HabitDay | undefined => {
    const h = habitsRef.current
    return h && h.date === toDateKey(new Date()) ? h : undefined
  }

  const patchHabits = async (patch: Parameters<typeof setHabits>[3]) => {
    setHabitError(null)
    const key = currentDay()
    const loaded = habitsRef.current
    const base = loaded && loaded.date === key ? loaded : { id: `${pid}:${key}`, profileId: pid, date: key }
    const optimistic = { ...base, ...patch }
    habitsRef.current = optimistic
    setHabitsState(optimistic)
    await guard(async () => {
      await setHabits(db, pid, key, patch)
    }, setHabitError)
  }

  const stepHabit = (key: 'waterGlasses' | 'sleepHours', delta: number, min: number, max: number) => {
    const cur = latestHabits()?.[key] ?? 0
    const next = Math.min(max, Math.max(min, cur + delta))
    if (next !== cur) void patchHabits({ [key]: next })
  }

  const saveSteps = async () => {
    const n = stepsText.trim() === '0' ? 0 : parsePositive(stepsText, MAX_STEPS)
    if (n === null || !Number.isInteger(n)) {
      return setHabitError(`Steps must be a whole number from 0 to ${MAX_STEPS}.`)
    }
    await patchHabits({ steps: n })
  }

  const water = habits?.waterGlasses ?? 0
  const sleep = habits?.sleepHours ?? 0
  const steps = habits?.steps ?? 0
  const mood = habits?.mood
  const g = profile.goals

  const greet = greeting(profile)
  return (
    <div className="gym today">
      <img className="home-banner" src={bannerUrl} alt="FITVYN, fitness and vitality" draggable={false} />
      <header className="today-head">
        <div>
          <p>{greet.title}</p>
          <h1>Today</h1>
          <p>{greet.line}</p>
        </div>
        {onHelp && (
          <button type="button" className="help-btn help-inline" aria-label="Help for this page" onClick={onHelp}>
            ?
          </button>
        )}
      </header>
      <InstallCard />

      <TrainCard
        db={db}
        profile={profile}
        onStart={(routineId) => onOpenGym(toDateKey(new Date()), { routineId })}
        onOpenRoutines={onOpenRoutines}
        onFree={() => onOpenGym(toDateKey(new Date()))}
        onOpenProgress={onOpenProgress}
        workedOut={workedOut}
      />
      <ThisWeek db={db} profile={profile} />
      <Achievements db={db} profile={profile} />
      <NewMedals db={db} profile={profile} stamp={`${foods.length}-${workedOut}`} />

      <section className="hero" aria-label="Summary">
        <Ring
          value={totalKcal(foods)}
          goal={g.kcal}
          label="Calories"
          unit="kcal"
          size={196}
          sub={g.kcal ? `of ${g.kcal} kcal eaten` : 'kcal eaten'}
          icon={<Icon name="flame" size={14} />}
        />
        <div className="hero-rings">
          <Ring value={water} goal={g.waterGlasses} label="Water" unit="glasses" tone="blue" size={68} compact icon={<Icon name="drop" size={12} />} />
          <Ring value={sleep} goal={g.sleepHours} label="Sleep" unit="hours" tone="blue" size={68} compact icon={<Icon name="moon" size={12} />} />
          <Ring value={steps} goal={g.steps} label="Steps" unit="steps" tone="red" size={68} compact icon={<Icon name="steps" size={12} />} />
          <Ring value={mood ?? 0} goal={5} label="Mood" unit="score" tone="red" size={68} compact hideGoal icon={<Icon name="smile" size={12} />} />
        </div>
      </section>

      {onOpenWalk && (
        <section className="card" aria-label="Walk tracker">
          <h2><Icon name="steps" size={18} /> Walk tracker</h2>
          {loadActive() && (
            <p>
              A walk is in progress. Continue or finish it.{' '}
              <button type="button" className="primary" onClick={onOpenWalk}>
                Open walk
              </button>
            </p>
          )}
          <button type="button" onClick={onOpenWalk}>
            Start a walk
          </button>
        </section>
      )}


      <WeightCard db={db} profile={profile} dayKey={dayKey} />

      <section className="card" aria-label="Food">
        <h2><Icon name="utensils" size={18} /> Food</h2>

        <div className="form-grid">
          <label className="wide">
            Food name
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          {micAvailable && (
            <button type="button" onClick={speakName}>
              Speak food name
            </button>
          )}
          {(!micAvailable || isInsecureOrigin()) && <p className="muted hint">{voiceBlockedMessage()}</p>}
          <label>
            Calories
            <input inputMode="numeric" value={kcal} onChange={(e) => setKcal(e.target.value)} />
          </label>
          <label>
            Meal
            <select value={meal} onChange={(e) => setMeal(e.target.value as FoodEntry['meal'])}>
              {MEALS.map((m) => (
                <option key={m} value={m}>
                  {sentence(m)}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="primary" onClick={submitFood}>
            Add food
          </button>
          {foodError && (
            <p role="alert" className="error">
              {foodError}
            </p>
          )}
        </div>

        {suggestions.length > 0 && (
          <div aria-label="Repeat suggestions" className="chip-row">
            {suggestions.map((s) => (
              <button type="button" key={s.id} onClick={() => repeat(s)}>
                {`${s.name} (${s.kcal} kcal)`}
              </button>
            ))}
          </div>
        )}

        {foods.length === 0 && <p className="empty">Nothing eaten yet today. Add your first meal above.</p>}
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
                        <option key={m} value={m}>
                          {sentence(m)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="button" className="primary" onClick={saveEdit}>
                    Save
                  </button>
                  <button type="button" onClick={() => setEditId(null)}>
                    Cancel
                  </button>
                  {editError && (
                    <p role="alert" className="error">
                      {editError}
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <span>{f.name}</span> <span>{`${f.kcal} kcal`}</span> <em>{sentence(f.meal)}</em>{' '}
                  <button type="button" aria-label={`Edit ${f.name}`} onClick={() => startEdit(f)}>
                    Edit
                  </button>
                  <button type="button" aria-label={`Delete ${f.name}`} onClick={() => removeFood(f.id)}>
                    Delete
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="card" aria-label="Habits">
        <h2><Icon name="bolt" size={18} /> Habits</h2>

        <div className="habit-row">
          <span className="habit-name"><Icon name="drop" size={18} /> Water</span>
          <button type="button" aria-label="Less water" disabled={water <= 0} onClick={() => stepHabit('waterGlasses', -1, 0, MAX_WATER)}>
            -
          </button>
          <span className="habit-value" data-testid="water-value" role="status">
            <strong>{water}</strong>
            <small>{g.waterGlasses ? `of ${g.waterGlasses} glasses` : 'glasses'}</small>
          </span>
          <button type="button" aria-label="More water" disabled={water >= MAX_WATER} onClick={() => stepHabit('waterGlasses', 1, 0, MAX_WATER)}>
            +
          </button>
        </div>

        <div className="habit-row">
          <span className="habit-name"><Icon name="moon" size={18} /> Sleep</span>
          <button type="button" aria-label="Less sleep" disabled={sleep <= 0} onClick={() => stepHabit('sleepHours', -0.5, 0, MAX_SLEEP)}>
            -
          </button>
          <span className="habit-value" data-testid="sleep-value" role="status">
            <strong>{sleep}</strong>
            <small>{g.sleepHours ? `of ${g.sleepHours} hours` : 'hours'}</small>
          </span>
          <button type="button" aria-label="More sleep" disabled={sleep >= MAX_SLEEP} onClick={() => stepHabit('sleepHours', 0.5, 0, MAX_SLEEP)}>
            +
          </button>
        </div>

        <div className="habit-row habit-steps">
          <Icon name="steps" size={18} />
          <label>
            Steps
            <input
              inputMode="numeric"
              value={stepsText}
              onChange={(e) => setStepsText(e.target.value)}
              onBlur={() => {
                if (stepsText.trim() !== '' && stepsText.trim() !== String(habits?.steps ?? '')) void saveSteps()
              }}
            />
          </label>
          <button type="button" onClick={saveSteps}>
            Save steps
          </button>
        </div>

        <div className="habit-mood-head">
          <span className="habit-name"><Icon name="smile" size={18} /> Mood</span>
          <span className="habit-value" data-testid="mood-value" role="status">
            {mood ? <><strong>{mood}</strong><small>of 5</small></> : <small>Not set</small>}
          </span>
        </div>
        <div role="group" aria-label="Mood" className="mood-row">
          {[1, 2, 3, 4, 5].map((m) => (
            <button
              type="button"
              key={m}
              aria-label={`Mood ${m}`}
              aria-pressed={mood === m}
              className={mood === m ? 'selected' : undefined}
              onClick={() => patchHabits({ mood: latestHabits()?.mood === m ? undefined : m })}
            >
              {m}
            </button>
          ))}
        </div>

        {habitError && (
          <p role="alert" className="error">
            {habitError}
          </p>
        )}
      </section>

      {voice.state && (
        <VoiceSheet
          title="Say the food name"
          instructions="Say the name of the food, for example:"
          examples={['dal and rice', 'banana']}
          state={voice.state}
          onTryAgain={speakName}
          onTypeInstead={voice.close}
        />
      )}

      <ReminderCard db={db} profile={profile} />

      <PhotoSlice src={photoOfDay(new Date())} className="daily-photo" />
    </div>
  )
}
