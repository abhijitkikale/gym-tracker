import { describe, expect, it } from 'vitest'
import { matchExercise } from './matchExercise'
import { STARTER_EXERCISES } from '../data/exercises'
import { SHARED_PROFILE_ID, type Exercise } from '../db/types'
import type { LibraryExercise } from '../data/libraryTypes'

const nameOf = (s: string, all: Exercise[] = STARTER_EXERCISES) => matchExercise(s, all)?.exercise.name

describe('matchExercise', () => {
  it('matches an exact name', () => {
    const m = matchExercise('incline dumbbell press', STARTER_EXERCISES)!
    expect(m.exercise.name).toBe('Incline dumbbell press')
    expect(m.score).toBeGreaterThan(0.9)
    expect(m.score).toBeLessThanOrEqual(1)
  })

  it('tolerates typos', () => {
    expect(nameOf('incline dumbell press')).toBe('Incline dumbbell press')
  })

  it('ignores case and punctuation', () => {
    expect(nameOf('Lat Pulldown, Wide Grip!')).toBe('Lat pulldown, wide grip')
  })

  it('tolerates word order', () => {
    expect(nameOf('press incline dumbbell')).toBe('Incline dumbbell press')
  })

  it('matches romanian deadlift and the rdl alias', () => {
    expect(nameOf('romanian deadlift')).toBe('Romanian deadlift (RDL)')
    expect(nameOf('rdl')).toBe('Romanian deadlift (RDL)')
    expect(nameOf('RDL')).toBe('Romanian deadlift (RDL)')
  })

  it('returns null for unrelated input', () => {
    expect(matchExercise('banana', STARTER_EXERCISES)).toBeNull()
    expect(matchExercise('', STARTER_EXERCISES)).toBeNull()
    expect(matchExercise('   ', STARTER_EXERCISES)).toBeNull()
  })

  it('returns a best candidate for short ambiguous input', () => {
    const m = matchExercise('bench', STARTER_EXERCISES)
    expect(m?.exercise.name).toMatch(/bench/i)
  })

  it('prefers the more specific exact match', () => {
    expect(nameOf('barbell row')).toBe('Barbell row')
    expect(nameOf('deadlift')).toBe('Deadlift')
  })

  it('matches custom exercises too', () => {
    const custom: Exercise = { id: 'c1', profileId: SHARED_PROFILE_ID, name: 'Cable woodchop', group: 'back', custom: true }
    expect(nameOf('cable woodchop', [...STARTER_EXERCISES, custom])).toBe('Cable woodchop')
    expect(nameOf('cable woodchopp', [...STARTER_EXERCISES, custom])).toBe('Cable woodchop')
  })

  it('does not confuse near neighbours', () => {
    expect(nameOf('dumbbell curl')).toBe('Dumbbell curl')
    expect(nameOf('incline dumbbell press')).toBe('Incline dumbbell press')
    expect(nameOf('barbell squat')).toBe('Barbell squat')
    expect(nameOf('dumbbell squats')).toBe('Dumbbell squat')
  })

  it('flags ambiguous bare words with alternatives', () => {
    for (const s of ['curl', 'press', 'incline dumbbell']) {
      const m = matchExercise(s, STARTER_EXERCISES)!
      expect(m.alternatives.length, s).toBeGreaterThan(0)
      expect(m.alternatives.length, s).toBeLessThanOrEqual(3)
      expect(m.alternatives).not.toContain(m.exercise)
    }
  })

  it('has no alternatives for clear matches', () => {
    expect(matchExercise('incline dumbbell press', STARTER_EXERCISES)!.alternatives).toEqual([])
    expect(matchExercise('rdl', STARTER_EXERCISES)!.alternatives).toEqual([])
  })

  it('breaks ties by list order, deterministically', () => {
    const mk = (id: string, name: string): Exercise => ({ id, profileId: SHARED_PROFILE_ID, name, group: 'biceps', custom: false })
    const a = mk('a', 'Zed curl')
    const b = mk('b', 'Curl')
    const c = mk('c', 'Alpha curl')
    const m1 = matchExercise('curl', [a, c, b])!
    const m2 = matchExercise('curl', [a, c, b])!
    expect(m1).toEqual(m2)
    expect(m1.exercise.id).toBe('b')
    const tied = matchExercise('zed alpha curl', [c, a])!
    expect(tied.exercise.id).toBe('c')
  })
})

describe('matchExercise with the library', () => {
  const lib = (libId: string, name: string, aliasList: string[] = []): LibraryExercise => ({
    libId, name, group: 'chest', equipment: 'barbell', category: 'strength', level: 'beginner',
    primary: [], secondary: [], steps: ['x'], tips: [], mistakes: [], aliases: aliasList, riskTags: [],
  })
  const row = (id: string, name: string, libId?: string): Exercise => ({ id, profileId: SHARED_PROFILE_ID, name, group: 'chest', custom: false, ...(libId ? { libId } : {}) })

  it('matches an unused library exercise by name', () => {
    const m = matchExercise('cable crossover', [], [lib('lib:cc', 'Cable Crossover')])!
    expect(m.exercise).toMatchObject({ id: 'lib:cc', libId: 'lib:cc', name: 'Cable Crossover' })
  })

  it('matches by library alias', () => {
    const m = matchExercise('skipping', [], [lib('lib:rope', 'Jump rope', ['skipping'])])!
    expect(m.exercise.libId).toBe('lib:rope')
  })

  it('a linked starter and its library entry give one match with no duplicate alternative', () => {
    const rows = [row('chest-bench', 'Flat barbell bench press', 'lib:bench')]
    const m = matchExercise('barbell bench press', rows, [lib('lib:bench', 'Barbell Bench Press - Medium Grip', ['barbell bench press'])])!
    expect(m.exercise.id).toBe('chest-bench')
    expect(m.alternatives).toEqual([])
  })

  it('a row is matched through the alias of its linked library entry', () => {
    const rows = [row('chest-bench', 'Flat barbell bench press', 'lib:bench')]
    const m = matchExercise('medium grip bench press', rows, [lib('lib:bench', 'Barbell Bench Press - Medium Grip')])!
    expect(m.exercise.id).toBe('chest-bench')
  })

  it('omitting the library behaves exactly as before', () => {
    expect(matchExercise('banana', STARTER_EXERCISES)).toBeNull()
    expect(matchExercise('incline dumbell press', STARTER_EXERCISES, [])?.exercise.name).toBe('Incline dumbbell press')
  })
})

test('a library entry with the same name as an unlinked row is not a second candidate', () => {
  const rows: Exercise[] = [{ id: 'legs-barbell-squat', profileId: SHARED_PROFILE_ID, name: 'Barbell squat', group: 'legs', custom: false }]
  const entry: LibraryExercise = {
    libId: 'lib:barbell-squat', name: 'Barbell Squat', group: 'legs', equipment: 'barbell', category: 'strength', level: 'beginner',
    primary: [], secondary: [], steps: ['x'], tips: [], mistakes: [], aliases: [], riskTags: [],
  }
  const m = matchExercise('barbell squat', rows, [entry])!
  expect(m.exercise.id).toBe('legs-barbell-squat')
  expect(m.alternatives).toEqual([])
})
