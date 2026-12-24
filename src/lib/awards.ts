import type { CardioEntry, Exercise, SetEntry } from '../db/types'
import { prEvents } from './analytics'
import { estimate1RM } from './records'

export interface Award {
  /** Also the name of its medal picture. */
  id: string
  name: string
  line: string
  target: number
  have: number
  earned: boolean
}

interface Stats {
  start: number
  routines: number
  meals: number
  workouts: number
  tonnes: number
  sets: number
  records: number
  km: number
  exercises: number
}

/** Things other than training that early medals are given for. */
export interface Extra {
  routines?: number
  /** Days with at least one meal logged */
  meals?: number
}

export function awardStats(sets: SetEntry[], cardio: CardioEntry[], extra: Extra = {}): Stats {
  const working = sets.filter((s) => !s.warmup)
  const dates = [...working.map((s) => s.date), ...cardio.map((c) => c.date)]
  return {
    start: 1,
    routines: extra.routines ?? 0,
    meals: extra.meals ?? 0,
    workouts: new Set(dates).size,
    tonnes: working.reduce((n, s) => n + s.weightKg * s.reps, 0) / 1000,
    sets: working.length,
    records: prEvents(working).length,
    km: cardio.reduce((n, c) => n + (c.km ?? 0), 0),
    exercises: new Set([...working.map((s) => s.exerciseId), ...cardio.map((c) => c.exerciseId)]).size,
  }
}

/** Easiest first: the first one is a gift and the next few come within days, so there is always one close. */
const LIST: [string, keyof Stats, number, string, string][] = [
  ['firstStep', 'start', 1, 'First step', 'Welcome to FITVYN. This one is on the house.'],
  ['firstRoutine', 'routines', 1, 'Planner', 'Your first routine is saved.'],
  ['firstWorkout', 'workouts', 1, 'First workout', 'Your first workout is logged.'],
  ['food1', 'meals', 1, 'First meal', 'Your first meal is logged.'],
  ['streak3', 'workouts', 3, 'Warming up', '3 workouts done.'],
  ['streak7', 'workouts', 7, 'Habit forming', '7 workouts done.'],
  ['food7', 'meals', 7, 'Food diary', 'Meals logged on 7 days.'],
  ['workouts10', 'workouts', 10, 'Regular', '10 workouts done.'],
  ['firstRecord', 'records', 1, 'New best', 'You beat your own record.'],
  ['tonne1', 'tonnes', 1, 'First tonne', 'Lifted 1,000 kg in total.'],
  ['km5', 'km', 5, 'First 5 km', '5 km of walking or running.'],
  ['sets100', 'sets', 100, 'Hundred sets', '100 working sets.'],
  ['streak30', 'workouts', 30, 'Dedicated', '30 workouts done.'],
  ['workouts50', 'workouts', 50, 'Committed', '50 workouts done.'],
  ['tonnes10', 'tonnes', 10, 'Ten tonnes', 'Lifted 10,000 kg in total.'],
  ['km21', 'km', 21, 'Half marathon', '21 km of walking or running.'],
  ['workouts100', 'workouts', 100, 'Century', '100 workouts done.'],
  ['km42', 'km', 42, 'Marathon', '42 km of walking or running.'],
  ['exercises75', 'exercises', 75, 'Explorer', 'Tried 75 different exercises.'],
  ['sets1000', 'sets', 1000, 'Set machine', '1,000 working sets.'],
  ['tonnes100', 'tonnes', 100, 'Heavy mover', 'Lifted 100,000 kg in total.'],
  ['records100', 'records', 100, 'Record breaker', '100 personal records.'],
  ['workouts365', 'workouts', 365, 'A year of work', '365 workouts done.'],
]

export function awards(sets: SetEntry[], cardio: CardioEntry[], extra?: Extra): Award[] {
  const s = awardStats(sets, cardio, extra)
  return LIST.map(([id, key, target, name, line]) => ({ id, name, line, target, have: Math.min(s[key], target), earned: s[key] >= target }))
}

export interface Best {
  exerciseId: string
  name: string
  weightKg: number
  reps: number
  oneRm: number
  date: string
}

/** Heaviest working set of each weighted exercise, newest first. */
export function bests(sets: SetEntry[], exercises: Exercise[]): Best[] {
  const top = new Map<string, SetEntry>()
  for (const s of sets) {
    if (s.warmup || s.weightKg <= 0) continue
    const t = top.get(s.exerciseId)
    if (!t || s.weightKg > t.weightKg || (s.weightKg === t.weightKg && s.reps > t.reps)) top.set(s.exerciseId, s)
  }
  return [...top.values()]
    .map((s) => ({ exerciseId: s.exerciseId, name: exercises.find((e) => e.id === s.exerciseId)?.name ?? 'Exercise', weightKg: s.weightKg, reps: s.reps, oneRm: estimate1RM(s.weightKg, s.reps, 'epley') ?? s.weightKg, date: s.date }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.name.localeCompare(b.name)))
}
