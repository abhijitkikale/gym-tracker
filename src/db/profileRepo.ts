import { newId, type GymDb } from './db'
import type { Profile } from './types'

const defaultProfile = (): Profile => ({
  id: newId(),
  name: 'Me',
  sex: 'male',
  lengthUnit: 'cm',
  weightUnit: 'kg',
  sugarUnit: 'mgdl',
  voiceLang: 'en-IN',
  goals: {},
  toleranceCm: 1,
})

export async function getActiveProfile(db: GymDb): Promise<Profile> {
  return db.transaction('rw', db.profiles, async () => {
    const existing = await db.profiles.toCollection().first()
    if (existing) return { ...defaultProfile(), ...existing, goals: { ...existing.goals } }
    const p = defaultProfile()
    await db.profiles.add(p)
    return p
  })
}

export async function updateProfile(
  db: GymDb,
  patch: Partial<Omit<Profile, 'id'>>,
): Promise<Profile> {
  return db.transaction('rw', db.profiles, async () => {
    const current = await getActiveProfile(db)
    const next: Profile = { ...current, ...patch, id: current.id }
    await db.profiles.put(next)
    return next
  })
}
