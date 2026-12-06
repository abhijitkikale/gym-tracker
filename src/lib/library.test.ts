import { beforeEach, describe, expect, it } from 'vitest'
import type { LibraryExercise } from '../data/libraryTypes'
import { STARTER_LIB_MAP } from '../data/starterLibMap'
import { findByLibId, loadLibrary, resetLibraryCache, searchLibrary } from './library'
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
    expect(await loadLibrary(async () => lib)).toBe(lib)
    expect(await loadLibrary(() => Promise.reject(new Error('x')))).toBe(lib)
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
