import type { LengthUnit, WeightUnit } from '../lib/units'

export const SHARED_PROFILE_ID = 'shared'

export interface HealthyRange {
  min?: number
  max?: number
  maxExclusive?: boolean
}

export interface Profile {
  id: string
  name: string
  sex: 'male' | 'female'
  heightCm?: number
  lengthUnit: LengthUnit
  weightUnit: WeightUnit
  sugarUnit: 'mgdl' | 'mmol'
  voiceLang: string
  /** Counting voice name; undefined or 'auto' picks a male English voice. */
  voiceName?: string
  goals: { kcal?: number; waterGlasses?: number; sleepHours?: number; steps?: number }
  toleranceCm: number
  /** Speak and beep when a walk pauses or resumes; on unless false. */
  walkAlerts?: boolean
  /** Speak a short message at every kilometre of a walk; on unless false. */
  walkKmAlerts?: boolean
  /** Experimental: loop silent audio during a walk. Off unless true. */
  walkKeepRunning?: boolean
  lastBackupAt?: string
  ranges?: Record<string, HealthyRange>
  /** Set once the first-run wizard was done or skipped; existing profiles are treated as set up. */
  onboarded?: boolean
  /** Name and goal of the main plan, shown above the routines (for example "Reach 80 kg"). */
  planName?: string
  goalText?: string
  fitnessGoals?: string[]
  level?: 'beginner' | 'intermediate' | 'advanced'
  daysPerWeek?: number
  equipment?: string[]
  injuries?: string[]
  birthYear?: number
  weeklyTarget?: number
  theme?: 'dark' | 'light'
  language?: string
  reminders?: Record<string, unknown>
}

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'legs'
  | 'cardio'
  | 'core'
  | 'glutes'
  | 'calves'
  | 'forearms'

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'legs',
  'cardio',
  'core',
  'glutes',
  'calves',
  'forearms',
]

export interface Exercise {
  id: string
  profileId: string
  name: string
  group: MuscleGroup
  custom: boolean
  /** Link to the bundled exercise library entry, when there is one. */
  libId?: string
  /** A YouTube link the user saved for this exercise. */
  videoUrl?: string
}

export interface Workout {
  id: string
  profileId: string
  /** local YYYY-MM-DD */
  date: string
}

export interface SetEntry {
  id: string
  profileId: string
  date: string
  exerciseId: string
  setNo: number
  weightKg: number
  reps: number
  sessionId?: string
  warmup?: boolean
  /** Rate of perceived exertion, 1 to 10. */
  rpe?: number
  note?: string
  supersetGroup?: number
  /** Id of the set this drop set follows. */
  dropOf?: string
  sample?: true
}

/** One workout as it happened. Older workouts have a `workouts` row but no session. */
export interface Session {
  id: string
  profileId: string
  date: string
  startedAt: string
  endedAt?: string
  routineId?: string
  name?: string
  note?: string
  sample?: true
}

/** libId when the exercise is in the library, otherwise its name; resolved to an Exercise row when used. */
export interface RoutineItem {
  libId?: string
  exerciseId?: string
  name?: string
  sets: number
  repsMin: number
  repsMax: number
  restSec?: number
  note?: string
  supersetGroup?: number
  /** Start with a lighter warm-up set. */
  warmup?: boolean
  /** End with a drop set. */
  drop?: boolean
}

export interface Routine {
  id: string
  profileId: string
  name: string
  templateId?: string
  /** Kind of day (push, pull, legs, cardio ...), see lib/dayTypes. */
  dayType?: string
  items: RoutineItem[]
  createdAt: string
  updatedAt: string
  sample?: true
}

export interface ProgramDay {
  week: number
  dayNo: number
  routineId: string
  /** Planned calendar date (YYYY-MM-DD). Older programs have none; it is worked out from `startedOn`. */
  date?: string
}

export interface ProgramPhase {
  name: string
  fromWeek: number
  toWeek: number
}

export interface Program {
  id: string
  profileId: string
  name: string
  templateId?: string
  weeks: number
  days: ProgramDay[]
  phases?: ProgramPhase[]
  startedOn?: string
  /** Name of the trainer who set this plan, if any. */
  trainer?: string
  /** Weekdays the person trains on (0 = Sunday). Older programs have none. */
  weekdays?: number[]
  currentPos: { week: number; dayNo: number }
  active: boolean
  sample?: true
}

export interface CardioEntry {
  id: string
  profileId: string
  date: string
  exerciseId: string
  minutes?: number
  km?: number
  kcal?: number
  speed?: number
  incline?: number
  bpm?: number
  /** Walk tracker route: at most 200 [lat, lon] points, 5 decimals. Stays on this phone. */
  route?: [number, number][]
  /** Whole walk, one list per stretch (a locked screen starts a new one): at most 2000 points, 5 decimals. Older entries only have `route`. */
  routeSegments?: [number, number][][]
}

export interface FoodEntry {
  id: string
  profileId: string
  date: string
  name: string
  kcal: number
  meal: 'breakfast' | 'lunch' | 'snack' | 'dinner'
}

/** id is `${profileId}:${date}` */
export interface HabitDay {
  id: string
  profileId: string
  date: string
  waterGlasses?: number
  sleepHours?: number
  steps?: number
  mood?: number
  /** Practice row added by the sample data tool. */
  sample?: true
}

/** value: cm for body parts, kg for weight and leanMass, percent for bodyFat */
export interface BodyReading {
  id: string
  profileId: string
  part: string
  date: string
  value: number
}

/** id is `${profileId}:${part}` */
export interface BodyGoal {
  id: string
  profileId: string
  part: string
  value: number
  /** Practice row added by the sample data tool. */
  sample?: true
}

export interface HealthReading {
  id: string
  profileId: string
  kind: 'sugarFasting' | 'sugarPost' | 'hba1c' | 'bp' | 'chol'
  date: string
  values: Record<string, number>
}

export interface PeriodEntry {
  id: string
  profileId: string
  startDate: string
  endDate?: string
}

/** A note about a progress photo. Only the file name is kept, never the photo or a link to it. */
export interface PhotoNote {
  id: string
  profileId: string
  date: string
  pose: 'front' | 'side' | 'back' | 'other'
  fileName: string
  weightKg?: number
  note?: string
}

/** Every table whose rows carry a `profileId` (all except `profiles`). */
export const PROFILE_TABLES: string[] = [
  'exercises',
  'workouts',
  'sets',
  'cardio',
  'food',
  'habits',
  'bodyReadings',
  'bodyGoals',
  'healthReadings',
  'periods',
  'photoNotes',
  'sessions',
  'routines',
  'programs',
]
