import { describe, expect, it } from 'vitest'
import { STARTER_EXERCISES } from './exercises'
import { SHARED_PROFILE_ID } from '../db/types'

const inGroup = (g: string) => STARTER_EXERCISES.filter((e) => e.group === g)

describe('STARTER_EXERCISES', () => {
  it('has the documented counts per group', () => {
    expect(inGroup('chest')).toHaveLength(8)
    expect(inGroup('back')).toHaveLength(10)
    expect(inGroup('shoulders')).toHaveLength(11)
    expect(inGroup('biceps')).toHaveLength(5)
    expect(inGroup('triceps')).toHaveLength(6)
    expect(inGroup('legs')).toHaveLength(15)
    expect(STARTER_EXERCISES.filter((e) => e.group !== 'cardio')).toHaveLength(55)
  })

  it('includes the cardio starters', () => {
    expect(inGroup('cardio').map((e) => e.name)).toEqual(['Treadmill', 'Cycling', 'Rowing', 'Stair climber', 'Walking', 'Running'])
  })

  it('has unique ids, shared profile and custom false', () => {
    expect(new Set(STARTER_EXERCISES.map((e) => e.id)).size).toBe(STARTER_EXERCISES.length)
    for (const e of STARTER_EXERCISES) {
      expect(e.profileId).toBe(SHARED_PROFILE_ID)
      expect(e.custom).toBe(false)
    }
  })
})
