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
export async function loadLibrary(loader: LibraryLoader = defaultLoader): Promise<LibraryExercise[]> {
  if (cached) return cached
  try {
    const lib = await loader()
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
  filter: { group?: MuscleGroup; equipment?: string } = {},
): LibraryExercise[] {
  const words = normaliseName(q).split(' ').filter(Boolean)
  return lib
    .filter((e) => (!filter.group || e.group === filter.group) && (!filter.equipment || e.equipment === filter.equipment))
    .filter((e) => {
      const hay = normaliseName([e.name, ...e.aliases].join(' '))
      return words.every((w) => hay.includes(w))
    })
    .sort((a, b) => a.name.length - b.name.length || a.name.localeCompare(b.name))
}
