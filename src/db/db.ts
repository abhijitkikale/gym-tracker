import Dexie, { type Table } from 'dexie'
import type {
  BodyGoal,
  BodyReading,
  CardioEntry,
  Exercise,
  FoodEntry,
  HabitDay,
  HealthReading,
  PeriodEntry,
  PhotoNote,
  Profile,
  Program,
  Routine,
  SetEntry,
  Session,
  Workout,
} from './types'

export const newId = (): string =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 10)}`

export class GymDb extends Dexie {
  profiles!: Table<Profile, string>
  exercises!: Table<Exercise, string>
  workouts!: Table<Workout, string>
  sets!: Table<SetEntry, string>
  cardio!: Table<CardioEntry, string>
  food!: Table<FoodEntry, string>
  habits!: Table<HabitDay, string>
  bodyReadings!: Table<BodyReading, string>
  bodyGoals!: Table<BodyGoal, string>
  healthReadings!: Table<HealthReading, string>
  periods!: Table<PeriodEntry, string>
  photoNotes!: Table<PhotoNote, string>
  sessions!: Table<Session, string>
  routines!: Table<Routine, string>
  programs!: Table<Program, string>

  constructor(name: string) {
    super(name)
    this.version(1).stores({
      profiles: 'id',
      exercises: 'id, profileId, group',
      workouts: 'id, profileId, [profileId+date]',
      sets: 'id, profileId, exerciseId, [profileId+date]',
      cardio: 'id, profileId, exerciseId, [profileId+date]',
      food: 'id, profileId, [profileId+date]',
      habits: 'id, profileId, [profileId+date]',
      bodyReadings: 'id, profileId, [profileId+part]',
      bodyGoals: 'id, profileId, [profileId+part]',
      healthReadings: 'id, profileId, [profileId+kind]',
      periods: 'id, profileId, startDate',
    })
    // v2 adds the photo note table; existing tables and rows are untouched.
    this.version(2).stores({ photoNotes: 'id, profileId, [profileId+date]' })
    // v3 adds training tables and indexes; existing rows are untouched.
    this.version(3).stores({
      exercises: 'id, profileId, group, libId',
      sets: 'id, profileId, exerciseId, sessionId, [profileId+date]',
      sessions: 'id, profileId, [profileId+date]',
      routines: 'id, profileId',
      programs: 'id, profileId',
    })
  }
}

export const openDb = (name = 'gym-tracker'): GymDb => new GymDb(name)
