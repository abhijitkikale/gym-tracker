import { CARDIO_LIBRARY } from '../data/cardioLibrary'
import type { LibraryExercise } from '../data/libraryTypes'
import type { MuscleGroup } from '../db/types'

export type LibraryLoader = () => Promise<LibraryExercise[]>

const defaultLoader: LibraryLoader = async () => {
  const mod = await import('../data/library.json')
  return [...(mod.default as LibraryExercise[]), ...CARDIO_LIBRARY]
}

let cached: LibraryExercise[] | null = null

/** Loads the bundled library once. Returns an empty list (never throws) if it cannot be loaded. */
const KEEP = new Set(['EZ', 'DB', 'JM', 'T', 'BOSU', 'Romanian', 'Russian', 'Arnold', 'Bradford', 'Cuban', 'Jefferson', 'Turkish', 'Zottman', 'Zercher', 'Scott', 'Smith', 'Bulgarian', 'Janda', 'Gironda', 'Frankenstein', 'London', 'Rocky', 'Judo', 'Pendlay', 'Olympic', 'Sumo'])

/** Sentence case like the starter list ("Barbell squat"), keeping acronyms and proper nouns. */
export function displayName(name: string): string {
  const out = name.replace(/[A-Za-z]+/g, (w, offset: number) => {
    if (KEEP.has(w) || KEEP.has(w.toUpperCase())) return KEEP.has(w) ? w : w.toUpperCase()
    return offset === 0 ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase()
  })
  return out
}

export async function loadLibrary(loader: LibraryLoader = defaultLoader): Promise<LibraryExercise[]> {
  if (cached) return cached
  try {
    const lib = (await loader()).map((e) => ({ ...e, name: displayName(e.name) }))
    cached = lib
    return lib
  } catch {
    return []
  }
}

export function resetLibraryCache(): void {
  cached = null
}

export const normaliseName = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

export function findByLibId(lib: LibraryExercise[], libId: string): LibraryExercise | undefined {
  return lib.find((e) => e.libId === libId)
}

/** Every word typed must appear in the name or an alias. Shorter names come first. */
export function searchLibrary(
  lib: LibraryExercise[],
  q: string,
  filter: { group?: MuscleGroup; equipment?: string; muscle?: string } = {},
): LibraryExercise[] {
  const words = normaliseName(q).split(' ').filter(Boolean)
  return lib
    .filter((e) => (!filter.group || e.group === filter.group) && (!filter.equipment || e.equipment === filter.equipment) &&
        (!filter.muscle || e.primary.includes(filter.muscle)))
    .filter((e) => {
      const hay = normaliseName([e.name, ...e.aliases].join(' '))
      return words.every((w) => hay.includes(w))
    })
    .sort((a, b) => a.name.length - b.name.length || a.name.localeCompare(b.name))
}

/** Exercises that raise the heart rate and are timed (minutes) rather than counted in sets: all cardio plus burpees, mountain climbers, skipping, running and walking forms. */
export const isCardioLike = (e: Pick<LibraryExercise, 'name' | 'group'>): boolean =>
  e.group === 'cardio' || (/^(burpee|mountain climber|skipping|fast skipping|high knee|jumping jack|jog|run|walk|walking|brisk|power walk|sprint|battle rope|shadow box)/i.test(e.name) && !/lunge/i.test(e.name))
