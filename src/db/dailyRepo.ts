import type { GymDb } from './db'
import { newId } from './db'
import type { FoodEntry, HabitDay } from './types'

type Meal = FoodEntry['meal']

export const MAX_SUGGESTIONS = 8

export function mealForTime(d: Date): Meal {
  const h = d.getHours()
  if (h < 11) return 'breakfast'
  if (h < 15) return 'lunch'
  if (h < 19) return 'snack'
  return 'dinner'
}

function assertKcal(kcal: number): void {
  if (!Number.isFinite(kcal) || kcal <= 0) throw new Error('kcal must be above 0')
}

export async function addFood(
  db: GymDb,
  profileId: string,
  date: string,
  name: string,
  kcal: number,
  meal: Meal,
): Promise<FoodEntry> {
  assertKcal(kcal)
  const trimmed = name.trim()
  if (!trimmed) throw new Error('name is required')
  const entry: FoodEntry = { id: newId(), profileId, date, name: trimmed, kcal, meal }
  await db.food.add(entry)
  return entry
}

export async function updateFood(
  db: GymDb,
  id: string,
  patch: Partial<Pick<FoodEntry, 'name' | 'kcal' | 'meal'>>,
): Promise<FoodEntry> {
  if (patch.kcal !== undefined) assertKcal(patch.kcal)
  if (patch.name !== undefined && !patch.name.trim()) throw new Error('name is required')
  return db.transaction('rw', db.food, async () => {
    const current = await db.food.get(id)
    if (!current) throw new Error('food entry not found')
    const next: FoodEntry = {
      ...current,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() : current.name,
    }
    await db.food.put(next)
    return next
  })
}

export async function deleteFood(db: GymDb, id: string): Promise<void> {
  await db.food.delete(id)
}

export function listFood(db: GymDb, profileId: string, date: string): Promise<FoodEntry[]> {
  return db.food.where('[profileId+date]').equals([profileId, date]).toArray()
}

/** Food entries with `from <= date <= to` (inclusive), oldest first. */
export async function listFoodRange(db: GymDb, profileId: string, from: string, to: string): Promise<FoodEntry[]> {
  const rows = await db.food.where('[profileId+date]').between([profileId, from], [profileId, to], true, true).toArray()
  return rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

/** Habit days with `from <= date <= to` (inclusive), oldest first. */
export async function listHabitsRange(db: GymDb, profileId: string, from: string, to: string): Promise<HabitDay[]> {
  const rows = await db.habits.where('[profileId+date]').between([profileId, from], [profileId, to], true, true).toArray()
  return rows.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

export const totalKcal = (entries: FoodEntry[]): number => entries.reduce((s, e) => s + e.kcal, 0)

/** Distinct by name (case-insensitive), most recent first, at most 8. */
export async function repeatSuggestions(db: GymDb, profileId: string): Promise<FoodEntry[]> {
  const all = await db.food.where('profileId').equals(profileId).toArray()
  all.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  const seen = new Set<string>()
  const out: FoodEntry[] = []
  for (const e of all) {
    const key = e.name.trim().toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(e)
    if (out.length >= MAX_SUGGESTIONS) break
  }
  return out
}

const habitId = (profileId: string, date: string) => `${profileId}:${date}`

export async function getHabits(db: GymDb, profileId: string, date: string): Promise<HabitDay> {
  return (await db.habits.get(habitId(profileId, date))) ?? { id: habitId(profileId, date), profileId, date }
}

export async function setHabits(
  db: GymDb,
  profileId: string,
  date: string,
  patch: Partial<Pick<HabitDay, 'waterGlasses' | 'sleepHours' | 'steps' | 'mood'>>,
): Promise<HabitDay> {
  return db.transaction('rw', db.habits, async () => {
    const next: HabitDay = { ...(await getHabits(db, profileId, date)), ...patch }
    // A day the owner edits is theirs from then on.
    delete next.sample
    for (const k of Object.keys(next) as (keyof HabitDay)[]) if (next[k] === undefined) delete next[k]
    await db.habits.put(next)
    return next
  })
}
