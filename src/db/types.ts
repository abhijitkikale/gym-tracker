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
  /** Experimental: loop silent audio during a walk. Off unless true. */
  walkKeepRunning?: boolean
  lastBackupAt?: string
  ranges?: Record<string, HealthyRange>
}

export type MuscleGroup = 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'legs' | 'cardio'

export interface Exercise {
  id: string
  profileId: string
  name: string
  group: MuscleGroup
  custom: boolean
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
]
