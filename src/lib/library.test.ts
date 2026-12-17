import { beforeEach, describe, expect, it } from 'vitest'
import type { LibraryExercise } from '../data/libraryTypes'
import { STARTER_LIB_MAP } from '../data/starterLibMap'
import { displayName, findByLibId, loadLibrary, resetLibraryCache, searchLibrary } from './library'
import real from '../data/library.json'
import { CARDIO_LIBRARY } from '../data/cardioLibrary'

const entry = (libId: string, name: string, group: LibraryExercise['group'], equipment = 'barbell', aliases: string[] = []): LibraryExercise => ({
  libId, name, group, equipment, category: 'strength', level: 'beginner', primary: [], secondary: [], steps: ['x'], tips: [], mistakes: [], aliases, riskTags: [],
})
const lib = [
  entry('lib:bench', 'Barbell Bench Press - Medium Grip', 'chest', 'barbell', ['barbell bench press']),
  entry('lib:fly', 'Dumbbell Flyes', 'chest', 'dumbbell'),
  entry('lib:squat', 'Barbell Squat', 'legs'),
]

beforeEach(() => resetLibraryCache())

describe('library', () => {
  it('loadLibrary returns [] when the import rejects', async () => {
    expect(await loadLibrary(() => Promise.reject(new Error('offline')))).toEqual([])
  })
  it('loadLibrary caches a successful load', async () => {
    const ids = (await loadLibrary(async () => lib)).map((e) => e.libId)
    expect(ids).toEqual(lib.map((e) => e.libId))
    expect((await loadLibrary(() => Promise.reject(new Error('x')))).map((e) => e.libId)).toEqual(ids)
  })
  it('displayName uses sentence case but keeps acronyms and proper nouns', () => {
    expect(displayName('Barbell Deadlift')).toBe('Barbell deadlift')
    expect(displayName('EZ-Bar Curl')).toBe('EZ-bar curl')
    expect(displayName('Romanian Deadlift')).toBe('Romanian deadlift')
    expect(displayName('3/4 Sit-Up')).toBe('3/4 sit-up')
  })
  it('searchLibrary finds by alias and filters by group', () => {
    expect(searchLibrary(lib, 'bench press').map((e) => e.libId)).toEqual(['lib:bench'])
    expect(searchLibrary(lib, 'barbell', { group: 'legs' }).map((e) => e.libId)).toEqual(['lib:squat'])
    expect(searchLibrary(lib, '', { equipment: 'dumbbell' }).map((e) => e.libId)).toEqual(['lib:fly'])
  })
  it('findByLibId finds an entry', () => {
    expect(findByLibId(lib, 'lib:fly')?.name).toBe('Dumbbell Flyes')
  })
  it('every mapped starter points at a real library entry', () => {
    const ids = new Set([...(real as LibraryExercise[]), ...CARDIO_LIBRARY].map((e) => e.libId))
    for (const [starter, libId] of Object.entries(STARTER_LIB_MAP)) {
      expect(ids.has(libId), `${starter} -> ${libId}`).toBe(true)
    }
  })
})

describe('smart search', () => {
  const mk = (name: string, aliases: string[] = []) => ({ libId: name, name, group: 'chest', equipment: 'barbell', category: 'strength', level: 'beginner', primary: ['chest'], secondary: [], steps: [], tips: [], mistakes: [], aliases, riskTags: [] }) as never
  const lib = [mk('Flat barbell bench press'), mk('Incline dumbbell press'), mk('Push-Ups'), mk('Barbell curl')]
  test('words in any order, plurals, short forms and small typos', () => {
    expect(searchLibrary(lib, 'bench press flat')[0].name).toBe('Flat barbell bench press')
    expect(searchLibrary(lib, 'flat bench press')[0].name).toBe('Flat barbell bench press')
    expect(searchLibrary(lib, 'pushup')[0].name).toBe('Push-Ups')
    expect(searchLibrary(lib, 'db press')[0].name).toBe('Incline dumbbell press')
    expect(searchLibrary(lib, 'barbel curll')[0].name).toBe('Barbell curl')
    expect(searchLibrary(lib, 'squat')).toHaveLength(0)
    expect(searchLibrary([mk('Barbell bench press - medium grip'), mk('Incline bench press')], 'press bench flat').map((e) => e.name)).toEqual(['Barbell bench press - medium grip'])
  })
})
