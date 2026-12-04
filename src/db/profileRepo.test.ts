import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { openDb, type GymDb } from './db'
import { getActiveProfile, updateProfile } from './profileRepo'
import { PROFILE_TABLES } from './types'

let n = 0
const opened: GymDb[] = []
const fresh = () => {
  const db = openDb(`test-${Date.now()}-${n++}`)
  opened.push(db)
  return db
}

afterEach(async () => {
  while (opened.length) {
    const db = opened.pop()!
    await db.delete()
  }
})

describe('profileRepo', () => {
  it('creates one default profile on first call', async () => {
    const db = fresh()
    const a = await getActiveProfile(db)
    const b = await getActiveProfile(db)
    expect(b.id).toBe(a.id)
    expect(await db.profiles.count()).toBe(1)
    expect(a).toMatchObject({
      name: 'Me',
      sex: 'male',
      lengthUnit: 'cm',
      weightUnit: 'kg',
      sugarUnit: 'mgdl',
      voiceLang: 'en-IN',
      goals: {},
      toleranceCm: 1,
    })
  })

  it('updateProfile persists units', async () => {
    const db = fresh()
    const p = await getActiveProfile(db)
    const updated = await updateProfile(db, { lengthUnit: 'in', weightUnit: 'lb' })
    expect(updated.id).toBe(p.id)
    const again = await getActiveProfile(db)
    expect(again.lengthUnit).toBe('in')
    expect(again.weightUnit).toBe('lb')
  })

  it('every table in PROFILE_TABLES has a profileId index', () => {
    const db = fresh()
    expect(PROFILE_TABLES).not.toContain('profiles')
    expect(PROFILE_TABLES.length).toBe(db.tables.length - 1)
    for (const name of PROFILE_TABLES) {
      expect(db.table(name).schema.idxByName.profileId, name).toBeDefined()
    }
  })
})
