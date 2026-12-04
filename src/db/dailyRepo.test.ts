import 'fake-indexeddb/auto'
import { GymDb, newId } from './db'
import {
  addFood,
  deleteFood,
  getHabits,
  listFood,
  listFoodRange,
  listHabitsRange,
  mealForTime,
  repeatSuggestions,
  setHabits,
  totalKcal,
  updateFood,
} from './dailyRepo'

const mk = () => new GymDb(`t-${newId()}`)
const at = (h: number, m: number) => new Date(2026, 10, 1, h, m)

test('mealForTime boundaries', () => {
  expect(mealForTime(at(10, 59))).toBe('breakfast')
  expect(mealForTime(at(11, 0))).toBe('lunch')
  expect(mealForTime(at(14, 59))).toBe('lunch')
  expect(mealForTime(at(15, 0))).toBe('snack')
  expect(mealForTime(at(18, 59))).toBe('snack')
  expect(mealForTime(at(19, 0))).toBe('dinner')
})

test('addFood, listFood, totalKcal, update and delete', async () => {
  const db = mk()
  const a = await addFood(db, 'p', '2026-11-01', 'Egg', 70, 'breakfast')
  await addFood(db, 'p', '2026-11-01', 'Rice', 200, 'lunch')
  await addFood(db, 'p', '2026-11-02', 'Other day', 999, 'lunch')
  await addFood(db, 'q', '2026-11-01', 'Other profile', 999, 'lunch')
  const list = await listFood(db, 'p', '2026-11-01')
  expect(list).toHaveLength(2)
  expect(totalKcal(list)).toBe(270)
  expect(totalKcal([])).toBe(0)
  await updateFood(db, a.id, { kcal: 90 })
  expect(totalKcal(await listFood(db, 'p', '2026-11-01'))).toBe(290)
  await deleteFood(db, a.id)
  expect(await listFood(db, 'p', '2026-11-01')).toHaveLength(1)
})

test('food with zero or negative kcal is rejected', async () => {
  const db = mk()
  await expect(addFood(db, 'p', '2026-11-01', 'x', 0, 'lunch')).rejects.toThrow()
  await expect(addFood(db, 'p', '2026-11-01', 'x', -5, 'lunch')).rejects.toThrow()
  const a = await addFood(db, 'p', '2026-11-01', 'x', 5, 'lunch')
  await expect(updateFood(db, a.id, { kcal: 0 })).rejects.toThrow()
  expect(await listFood(db, 'p', '2026-11-01')).toHaveLength(1)
})

test('repeatSuggestions are distinct by name, newest first, max 8', async () => {
  const db = mk()
  await addFood(db, 'p', '2026-10-01', '2 rotis with dal', 300, 'lunch')
  await addFood(db, 'p', '2026-10-02', '2 Rotis With Dal', 320, 'lunch')
  await addFood(db, 'p', '2026-10-03', '2 rotis with dal', 310, 'dinner')
  await addFood(db, 'p', '2026-10-04', 'Banana', 90, 'snack')
  const s = await repeatSuggestions(db, 'p')
  expect(s.map((e) => e.name.toLowerCase())).toEqual(['banana', '2 rotis with dal'])
  expect(s[1].kcal).toBe(310)
  for (let i = 0; i < 12; i++) await addFood(db, 'p', '2026-10-10', `item${i}`, 10 + i, 'snack')
  expect(await repeatSuggestions(db, 'p')).toHaveLength(8)
})

test('setHabits merges fields and getHabits defaults to empty', async () => {
  const db = mk()
  expect(await getHabits(db, 'p', '2026-11-01')).toMatchObject({ id: 'p:2026-11-01', profileId: 'p', date: '2026-11-01' })
  await setHabits(db, 'p', '2026-11-01', { waterGlasses: 3 })
  const h = await setHabits(db, 'p', '2026-11-01', { sleepHours: 7.5 })
  expect(h).toMatchObject({ waterGlasses: 3, sleepHours: 7.5 })
  const cleared = await setHabits(db, 'p', '2026-11-01', { mood: undefined })
  expect(cleared.mood).toBeUndefined()
  expect((await getHabits(db, 'p', '2026-11-01')).waterGlasses).toBe(3)
})

test('listFoodRange and listHabitsRange are inclusive, per profile and ordered', async () => {
  const db = mk()
  await addFood(db, 'p', '2026-11-03', 'C', 30, 'lunch')
  await addFood(db, 'p', '2026-11-01', 'A', 10, 'lunch')
  await addFood(db, 'p', '2026-11-05', 'D', 40, 'lunch')
  await addFood(db, 'q', '2026-11-02', 'X', 99, 'lunch')
  const food = await listFoodRange(db, 'p', '2026-11-01', '2026-11-03')
  expect(food.map((f) => f.name)).toEqual(['A', 'C'])
  await setHabits(db, 'p', '2026-11-02', { waterGlasses: 3 })
  await setHabits(db, 'p', '2026-10-30', { steps: 5 })
  await setHabits(db, 'q', '2026-11-02', { waterGlasses: 9 })
  const habits = await listHabitsRange(db, 'p', '2026-10-31', '2026-11-02')
  expect(habits.map((h) => h.date)).toEqual(['2026-11-02'])
})
