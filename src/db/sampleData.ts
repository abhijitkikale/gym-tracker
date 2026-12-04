import { starterId } from '../data/exercises'
import { addDays } from '../lib/progress'
import type { GymDb } from './db'
import type { BodyGoal, BodyReading, CardioEntry, FoodEntry, HabitDay, HealthReading, SetEntry } from './types'

/** Ids of sample rows in tables with free-form ids start with this. Habit days and goals keep
 * their fixed id format and carry `sample: true` instead. */
export const SAMPLE_PREFIX = 'sample:'
const DAYS_BACK = 90

export interface SampleData {
  sets: SetEntry[]
  cardio: CardioEntry[]
  food: FoodEntry[]
  habits: HabitDay[]
  bodyReadings: BodyReading[]
  bodyGoals: BodyGoal[]
  healthReadings: HealthReading[]
}

const TABLES = ['sets', 'cardio', 'food', 'habits', 'bodyReadings', 'bodyGoals', 'healthReadings'] as const

function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const round = (n: number, step: number) => Math.round(n / step) * step
const r1 = (n: number) => Math.round(n * 10) / 10
const dayOfWeek = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

interface Lift {
  id: string
  start: number
  inc: number
  days: number[]
  sets: number
  low: number
  high: number
}

const LIFTS: Lift[] = [
  { id: starterId('chest', 'Flat barbell bench press'), start: 50, inc: 2.5, days: [1, 6], sets: 4, low: 6, high: 10 },
  { id: starterId('shoulders', 'Barbell overhead press'), start: 30, inc: 2.5, days: [1], sets: 3, low: 6, high: 10 },
  { id: starterId('triceps', 'Rope pushdown'), start: 25, inc: 2.5, days: [1, 6], sets: 3, low: 8, high: 12 },
  { id: starterId('legs', 'Barbell squat'), start: 60, inc: 5, days: [2], sets: 4, low: 6, high: 10 },
  { id: starterId('legs', 'Leg press'), start: 100, inc: 10, days: [2, 6], sets: 3, low: 8, high: 12 },
  { id: starterId('back', 'Deadlift'), start: 80, inc: 5, days: [4], sets: 3, low: 5, high: 8 },
  { id: starterId('back', 'Barbell row'), start: 45, inc: 2.5, days: [4, 6], sets: 3, low: 8, high: 12 },
  { id: starterId('biceps', 'Barbell curl'), start: 15, inc: 2.5, days: [4], sets: 3, low: 8, high: 12 },
]

const FOODS: Record<FoodEntry['meal'], [string, number][]> = {
  breakfast: [['Poha', 250], ['Upma', 230], ['Aloo paratha', 320], ['Idli sambar (3)', 210], ['Oats with milk', 220], ['Egg bhurji with toast', 280]],
  lunch: [['Roti dal (3 roti)', 460], ['Rice sabzi', 520], ['Rajma rice', 580], ['Chicken curry with roti', 620], ['Curd rice', 400]],
  snack: [['Chai', 90], ['Banana', 105], ['Roasted chana', 120], ['Sprouts chaat', 150], ['Whey shake', 130], ['Handful of almonds', 95]],
  dinner: [['Roti sabzi', 400], ['Dal khichdi', 430], ['Paneer bhurji with roti', 520], ['Vegetable pulao', 450], ['Moong dal chilla', 340]],
}

/** Deterministic, realistic practice history for `profileId`, ending on `today` (YYYY-MM-DD). */
export function buildSampleData(profileId: string, today: string): SampleData {
  const rand = rng(20261204)
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)]
  const pfx = `${SAMPLE_PREFIX}${profileId}:`
  const out: SampleData = { sets: [], cardio: [], food: [], habits: [], bodyReadings: [], bodyGoals: [], healthReadings: [] }
  const start = addDays(today, -DAYS_BACK)
  const state = new Map(LIFTS.map((l) => [l.id, { weight: l.start, target: l.low + 2 }]))
  const treadmill = starterId('cardio', 'Treadmill')

  for (let i = 0; i <= DAYS_BACK; i++) {
    const date = addDays(start, i)
    const dow = dayOfWeek(date)
    const week = Math.floor(i / 7)
    const deload = week % 6 === 5
    let trained = false

    if (rand() > 0.1) {
      for (const lift of LIFTS.filter((l) => l.days.includes(dow))) {
        // Saturday is a lighter, shorter day.
        if (dow === 6 && rand() < 0.35) continue
        const st = state.get(lift.id)!
        const weight = deload ? Math.max(lift.inc, round(st.weight * 0.9, 2.5)) : st.weight
        const n = lift.sets + (rand() < 0.2 ? -1 : 0)
        for (let s = 0; s < n; s++) {
          const reps = Math.max(lift.low - 1, Math.min(lift.high + 1, st.target - (s > 1 ? 1 : 0) - (rand() < 0.25 ? 1 : 0) + (deload ? 2 : 0)))
          out.sets.push({ id: `${pfx}set:${date}:${lift.id}:${s + 1}`, profileId, date, exerciseId: lift.id, setNo: s + 1, weightKg: weight, reps })
        }
        trained = true
        if (!deload) {
          if (st.target >= lift.high) {
            st.weight += lift.inc
            st.target = lift.low + 1
          } else if (rand() < 0.65) st.target += 1
        }
      }
    }

    if ((dow === 3 || dow === 0) && rand() < 0.55) {
      const minutes = 20 + Math.floor(rand() * 4) * 5
      const speed = r1(5.5 + rand() * 1.5)
      out.cardio.push({
        id: `${pfx}cardio:${date}`, profileId, date, exerciseId: treadmill, minutes,
        km: r1((minutes * speed) / 60), kcal: Math.round(minutes * (7.5 + rand() * 1.5)),
        speed, incline: pick([1, 1.5, 2, 3]), bpm: 128 + Math.floor(rand() * 20),
      })
      trained = true
    }

    if (rand() > 0.05) {
      const meals: FoodEntry['meal'][] = ['lunch']
      if (rand() < 0.85) meals.unshift('breakfast')
      if (rand() < 0.75) meals.push('snack')
      if (rand() < 0.8 || meals.length < 2) meals.push('dinner')
      meals.forEach((meal, k) => {
        const [name, kcal] = pick(FOODS[meal])
        out.food.push({ id: `${pfx}food:${date}:${k}`, profileId, date, name, kcal: kcal + Math.round((rand() - 0.5) * 30), meal })
      })
    }

    if (rand() > 0.07) {
      const steps = (trained ? 7500 : 5000) + rand() * 4000
      out.habits.push({
        id: `${profileId}:${date}`, profileId, date, sample: true,
        waterGlasses: 5 + Math.floor(rand() * 6),
        sleepHours: round(5.5 + rand() * 3, 0.5),
        steps: Math.round(steps / 50) * 50,
        mood: Math.max(1, Math.min(5, Math.round(3.4 + (rand() - 0.5) * 3))),
      })
    }
  }

  // Body readings every 10 days, newest on `today`.
  for (let k = 0; k <= 9; k++) {
    const date = addDays(today, -(DAYS_BACK - k * 10))
    const t = k / 9
    const noise = () => (rand() - 0.5) * 0.5
    const weight = r1(lerp(84, 79.5, t) + noise())
    const fat = r1(lerp(24, 21, t) + noise() * 0.6)
    const vals: Record<string, number> = {
      weight,
      waist: r1(lerp(96, 91, t) + noise()),
      belly: r1(lerp(99, 94.5, t) + noise()),
      chest: r1(lerp(102, 103.5, t) + noise()),
      arm_L: r1(lerp(33.5, 35, t) + noise() * 0.4),
      arm_R: r1(lerp(34, 35.5, t) + noise() * 0.4),
      thigh_L: r1(lerp(57, 58.5, t) + noise() * 0.5),
      thigh_R: r1(lerp(57.5, 59, t) + noise() * 0.5),
      bodyFat: fat,
      leanMass: r1(weight * (1 - fat / 100)),
    }
    for (const [part, value] of Object.entries(vals)) {
      out.bodyReadings.push({ id: `${pfx}body:${part}:${date}`, profileId, part, date, value })
    }
  }
  out.bodyGoals.push({ id: `${profileId}:waist`, profileId, part: 'waist', value: 88, sample: true })

  const health = (kind: HealthReading['kind'], offset: number, values: Record<string, number>) => {
    const date = addDays(today, -offset)
    out.healthReadings.push({ id: `${pfx}health:${kind}:${date}`, profileId, kind, date, values })
  }
  for (let k = 0; k < 13; k++) {
    health('sugarFasting', 3 + 7 * k, { mgdl: Math.round(lerp(92, 102, k / 12) + (rand() - 0.5) * 10) })
    if (k % 2 === 1) health('sugarPost', 4 + 7 * k, { mgdl: Math.round(lerp(128, 150, k / 12) + (rand() - 0.5) * 24) })
    const sys = Math.round(lerp(120, 132, k / 12) + (rand() - 0.5) * 8)
    health('bp', 2 + 7 * k, { systolic: sys, diastolic: Math.round(sys * 0.64 + (rand() - 0.5) * 6), pulse: 66 + Math.floor(rand() * 14) })
  }
  health('hba1c', 40, { percent: 5.9 })
  const chol = (offset: number, total: number, ldl: number, hdl: number, tg: number) =>
    health('chol', offset, { total, ldl, hdl, triglycerides: tg, vldl: Math.round(tg / 5), nonHdl: total - hdl })
  chol(80, 214, 134, 41, 176)
  chol(6, 189, 112, 46, 148)
  return out
}

/** Primary keys of sample rows for the profile, per table. */
async function sampleKeys(db: GymDb, profileId: string): Promise<Record<(typeof TABLES)[number], string[]>> {
  const prefix = `${SAMPLE_PREFIX}${profileId}:`
  const byPrefix = (t: 'sets' | 'cardio' | 'food' | 'bodyReadings' | 'healthReadings') =>
    db.table(t).where('id').startsWith(prefix).primaryKeys() as Promise<string[]>
  const flagged = async (t: 'habits' | 'bodyGoals') =>
    (await db.table(t).where('profileId').equals(profileId).filter((r) => r.sample === true).primaryKeys()) as string[]
  const [sets, cardio, food, bodyReadings, healthReadings, habits, bodyGoals] = await Promise.all([
    byPrefix('sets'), byPrefix('cardio'), byPrefix('food'), byPrefix('bodyReadings'), byPrefix('healthReadings'),
    flagged('habits'), flagged('bodyGoals'),
  ])
  return { sets, cardio, food, habits, bodyReadings, bodyGoals, healthReadings }
}

export async function hasSampleData(db: GymDb, profileId: string): Promise<boolean> {
  const k = await sampleKeys(db, profileId)
  return TABLES.some((t) => k[t].length > 0)
}

/** Deletes only the sample rows of the profile. Returns how many were removed. */
export async function removeSampleData(db: GymDb, profileId: string): Promise<number> {
  return db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    const k = await sampleKeys(db, profileId)
    let n = 0
    for (const t of TABLES) {
      await db.table(t).bulkDelete(k[t])
      n += k[t].length
    }
    return n
  })
}

/**
 * Replaces any earlier sample rows with a fresh set ending on `today`. Real entries are never
 * touched: a habit day or goal that already exists is skipped, and so is any day on which the
 * profile has its own sets, cardio or food.
 */
export async function loadSampleData(db: GymDb, profileId: string, today: string): Promise<number> {
  const data = buildSampleData(profileId, today)
  return db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    const k = await sampleKeys(db, profileId)
    for (const t of TABLES) await db.table(t).bulkDelete(k[t])
    const busy = async (t: 'sets' | 'cardio' | 'food') =>
      new Set((await db.table(t).where('profileId').equals(profileId).toArray()).map((r) => r.date as string))
    const [bs, bc, bf] = await Promise.all([busy('sets'), busy('cardio'), busy('food')])
    const rows = {
      ...data,
      sets: data.sets.filter((r) => !bs.has(r.date)),
      cardio: data.cardio.filter((r) => !bc.has(r.date)),
      food: data.food.filter((r) => !bf.has(r.date)),
    }
    let n = 0
    for (const t of TABLES) {
      const existing = new Set(
        (await db.table(t).bulkGet(rows[t].map((r) => r.id))).filter(Boolean).map((r) => (r as { id: string }).id),
      )
      const fresh = rows[t].filter((r) => !existing.has(r.id))
      await db.table(t).bulkAdd(fresh)
      n += fresh.length
    }
    return n
  })
}

