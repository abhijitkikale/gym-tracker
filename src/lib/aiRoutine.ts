import type { LibraryExercise } from '../data/libraryTypes'
import type { RoutineItem } from '../db/types'
import { isCardioLike, matchScore, normaliseName } from './library'

export interface PromptInput {
  sex: 'male' | 'female'
  age?: number
  heightCm?: number
  weightKg?: number
  level?: string
  injuries?: string[]
  goal: string
  minutes: number
  /** 0 = Sunday */
  weekdays: number[]
  kit: Kit
  unit: 'kg' | 'lb'
  /** "Barbell squat: 80 kg x 5" lines */
  bests: string[]
}

export type Kit = 'gym' | 'dumbbells' | 'body'

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const KIT_EQUIPMENT: Record<Kit, string[] | null> = {
  gym: null,
  dumbbells: ['dumbbell', 'body only', 'bands', 'kettlebells'],
  body: ['body only'],
}

export function exercisesFor(lib: LibraryExercise[], kit: Kit): LibraryExercise[] {
  const only = KIT_EQUIPMENT[kit]
  return lib.filter((e) => ['strength', 'powerlifting', 'plyometrics', 'cardio'].includes(e.category) && (!only || only.includes(e.equipment) || e.category === 'cardio'))
}

/** The text to paste into any AI chat. It asks only for things this app can save. */
export function buildPrompt(p: PromptInput, lib: LibraryExercise[]): string {
  const about = [
    `- ${p.sex === 'male' ? 'Male' : 'Female'}${p.age ? `, ${p.age} years old` : ''}${p.heightCm ? `, ${Math.round(p.heightCm)} cm` : ''}${p.weightKg ? `, ${Math.round(p.weightKg * 10) / 10} kg` : ''}.`,
    `- Goal: ${p.goal}.`,
    `- I train on ${p.weekdays.map((d) => DAYS[d]).join(', ')}, about ${p.minutes} minutes each time.`,
    ...(p.level ? [`- Level: ${p.level}.`] : []),
    ...(p.injuries?.length ? [`- Injuries or limits: ${p.injuries.join(', ')}. Avoid anything that could make them worse.`] : []),
    ...(p.bests.length ? ['- My heaviest sets so far (base the starting weights on these):', ...p.bests.map((b) => `  - ${b}`)] : ['- No workouts logged yet: treat me as a beginner and keep volume and weights conservative.']),
  ]
  const list = exercisesFor(lib, p.kit).map((e) => `${e.name} | ${e.primary[0] ?? e.group}${isCardioLike(e) ? ' | cardio' : ''}`)
  return `You are building a training routine for the FITVYN app.

About me:
${about.join('\n')}

Rules:
- Use only exercises from the list at the end, with the names copied exactly.
- One routine per kind of day (for example Push, Pull, Legs). Put every training weekday in the "days" of one routine.
- Weights are in ${p.unit}.
- Answer with JSON only, no other text, in this shape:

{
  "program": "Push Pull Legs",
  "weeks": 8,
  "routines": [
    {
      "name": "Push",
      "days": ["Monday"],
      "exercises": [
        {"name": "Barbell Bench Press - Medium Grip", "sets": 3, "reps": "8-12", "rest": 90, "warmup": true, "note": "Start with 40 ${p.unit}"},
        {"name": "Triceps Pushdown", "sets": 3, "reps": 12, "superset": true},
        {"name": "Running, Treadmill", "minutes": 15}
      ]
    }
  ]
}

"warmup" adds a light first set, "drop" adds a drop set at the end, "superset" links an exercise with the next one. Cardio takes "minutes" instead of sets and reps.

Exercises (name | muscle):
${list.join('\n')}
`
}

export interface AiExercise {
  /** As the AI wrote it */
  asked: string
  /** Library exercise it was matched to; undefined when this app has none, then it is added under the AI's name. */
  match?: LibraryExercise
  item: RoutineItem
}

export interface AiRoutine {
  name: string
  days: number[]
  exercises: AiExercise[]
}

export interface AiPlan {
  name: string
  weeks: number
  routines: AiRoutine[]
}

export function matchExercise(lib: LibraryExercise[], name: string): LibraryExercise | undefined {
  const want = normaliseName(name)
  const exact = lib.find((e) => normaliseName(e.name) === want) ?? lib.find((e) => e.aliases?.some((a) => normaliseName(a) === want))
  if (exact) return exact
  // Every word must be there, and the library name may add at most two more, so a different movement is not picked.
  const words = want.split(' ').length
  return lib
    .map((e) => ({ e, s: matchScore(e.name, name, e.aliases), extra: normaliseName(e.name).split(' ').length - words }))
    .filter((x) => x.s > 0 && x.extra <= 2)
    .sort((a, b) => b.s - a.s || a.extra - b.extra)[0]?.e
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const int = (v: unknown, lo: number, hi: number): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number.parseInt(v, 10) : Number.NaN
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : undefined
}

function reps(v: unknown): [number, number] {
  const m = typeof v === 'string' ? /^\s*(\d+)\s*[-–]\s*(\d+)/.exec(v) : null
  if (m) {
    const a = int(m[1], 1, 100)!
    return [a, Math.max(a, int(m[2], 1, 100)!)]
  }
  const n = int(v, 1, 100)
  return n ? [n, n] : [8, 12]
}

/** Reads the AI's answer. Text around the JSON is ignored; every value is checked and clamped. */
export function parsePlan(text: string, lib: LibraryExercise[]): AiPlan {
  const from = text.indexOf('{')
  const to = text.lastIndexOf('}')
  let raw: unknown
  try {
    raw = JSON.parse(text.slice(from, to + 1))
  } catch {
    throw new Error('That does not look like the answer from the AI. Copy its whole reply, from the first { to the last }.')
  }
  const root = obj(raw)
  const weekList = arr(root.weeks)
  const source = weekList.length ? arr(obj(weekList[0]).routines) : arr(root.routines)
  let group = 0
  const routines = source.slice(0, 7).map((r, ri): AiRoutine => {
    const ro = obj(r)
    let linked = false
    const exercises = arr(ro.exercises)
      .slice(0, 30)
      .flatMap((x): AiExercise[] => {
        const e = obj(x)
        const asked = str(e.name, 80)
        if (!asked) return []
        const match = matchExercise(lib, asked)
        const plan = arr(e.plan).map(obj)
        const working = plan.filter((s) => s.type !== 'warmup' && s.type !== 'drop')
        const minutes = int(e.minutes, 1, 600) ?? (int(e.time, 1, 36000) && Math.max(1, Math.round(int(e.time, 1, 36000)! / 60)))
        const [repsMin, repsMax] = minutes ? [1, 1] : reps(e.reps ?? working[0]?.reps)
        const rest = int(e.rest, 0, 900)
        const weight = int(e.weight, 1, 500)
        const note = [minutes ? `${minutes} min` : '', str(e.note ?? e.logging_note, 120), weight && !e.note ? `Start ${weight}` : ''].filter(Boolean).join('. ')
        const superset = e.superset === true || e.jumpset === true
        if (superset && !linked) group++
        const item: RoutineItem = {
          ...(match ? { libId: match.libId } : {}),
          name: match?.name ?? asked,
          sets: minutes ? 1 : (int(e.sets, 1, 10) ?? (working.length ? Math.min(10, working.length) : 3)),
          repsMin,
          repsMax,
          ...(rest !== undefined ? { restSec: rest } : {}),
          ...(note ? { note } : {}),
          ...(superset || linked ? { supersetGroup: group } : {}),
          ...(e.warmup === true || e.type === 'warmup' || plan.some((s) => s.type === 'warmup') ? { warmup: true } : {}),
          ...(e.drop === true || e.type === 'drop' || plan.some((s) => s.type === 'drop') ? { drop: true } : {}),
        }
        linked = superset
        return [{ asked, match, item }]
      })
    const days = [...new Set(arr(ro.days).map((d) => DAYS.findIndex((n) => n.slice(0, 3).toLowerCase() === str(d, 12).slice(0, 3).toLowerCase())).filter((d) => d >= 0))]
    return { name: str(ro.name, 40) || `Day ${ri + 1}`, days, exercises }
  })
  const kept = routines.filter((r) => r.exercises.length)
  if (!kept.length) throw new Error('No exercises found in that answer. Ask the AI to answer with the JSON only.')
  return { name: str(root.program, 40) || 'AI plan', weeks: weekList.length ? Math.min(52, weekList.length) : (int(root.weeks, 1, 52) ?? 8), routines: kept }
}

/** The routines in the order they are trained in a week (Monday first), and those weekdays. */
export function weekOrder(plan: AiPlan): { weekdays: number[]; order: number[] } {
  const slots = plan.routines.flatMap((r, i) => r.days.map((d) => ({ d, i })))
  const seen = new Set<number>()
  const week = slots.sort((a, b) => ((a.d + 6) % 7) - ((b.d + 6) % 7)).filter((s) => !seen.has(s.d) && seen.add(s.d))
  if (!week.length) return { weekdays: [], order: plan.routines.map((_, i) => i) }
  return { weekdays: week.map((s) => s.d), order: week.map((s) => s.i) }
}
