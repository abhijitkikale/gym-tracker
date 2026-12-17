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

const SYNONYMS: Record<string, string[]> = {
  db: ['dumbbell'], dumbell: ['dumbbell'], bb: ['barbell'], kb: ['kettlebell'], bw: ['bodyweight'],
  pushup: ['push up'], pullup: ['pull up'], situp: ['sit up'], chinup: ['chin up'],
  abs: ['abdominal', 'crunch'], tricep: ['triceps'], bicep: ['biceps'], delts: ['shoulder'], quads: ['quadriceps', 'squat'],
  glute: ['glutes'], lat: ['lats'], pecs: ['chest'], jog: ['run'], skipping: ['jump rope'],
}

/** Edit distance, giving up early once it exceeds `max`. */
function within(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let lo = i
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      lo = Math.min(lo, cur[j])
    }
    if (lo > max) return false
    prev = cur
  }
  return prev[b.length] <= max
}

/** How well one typed word matches a text: 3 whole word, 2 inside a word or run together, 1 a small typo, 0 no match. */
function wordScore(w: string, hay: string, tokens: string[], flat: string): number {
  // "Flat" is how people say a bench press that is neither incline nor decline.
  if (w === 'flat' && !tokens.includes('flat')) return /incline|decline/.test(hay) || !/bench/.test(hay) ? 0 : 1
  const alts = [w, ...(SYNONYMS[w] ?? [])]
  let best = 0
  for (const a of alts) {
    if (tokens.includes(a) || (a.endsWith('s') && tokens.includes(a.slice(0, -1)))) best = Math.max(best, 3)
    else if (hay.includes(a) || flat.includes(a.replace(/ /g, ''))) best = Math.max(best, 2)
    else if (a.length >= 4 && tokens.some((t) => within(a, t, a.length >= 8 ? 2 : 1))) best = Math.max(best, 1)
  }
  return best
}

/** Smart match of typed words against a name: any order, plurals, run-together words ("pushup"), short forms ("db") and small typos. Returns a score, 0 when some word does not match. */
export function matchScore(name: string, q: string, extra: string[] = []): number {
  const words = normaliseName(q).split(' ').filter(Boolean)
  if (words.length === 0) return 1
  const hay = normaliseName([name, ...extra].join(' '))
  const tokens = hay.split(' ')
  const flat = hay.replace(/ /g, '')
  let total = 0
  for (const w of words) {
    const sc = wordScore(w, hay, tokens, flat)
    if (sc === 0) return 0
    total += sc
  }
  return total
}

/** Every word typed must match the name or an alias, in any order; better matches come first, then shorter names. */
export function searchLibrary(
  lib: LibraryExercise[],
  q: string,
  filter: { group?: MuscleGroup; equipment?: string; muscle?: string } = {},
): LibraryExercise[] {
  return lib
    .filter((e) => (!filter.group || e.group === filter.group) && (!filter.equipment || e.equipment === filter.equipment) &&
        (!filter.muscle || e.primary.includes(filter.muscle)))
    .map((e) => ({ e, s: matchScore(e.name, q, e.aliases) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.e.name.length - b.e.name.length || a.e.name.localeCompare(b.e.name))
    .map((x) => x.e)
}

/** Exercises that raise the heart rate and are timed (minutes) rather than counted in sets: all cardio plus burpees, mountain climbers, skipping, running and walking forms. */
export const isCardioLike = (e: Pick<LibraryExercise, 'name' | 'group'>): boolean =>
  e.group === 'cardio' || (/^(burpee|mountain climber|skipping|fast skipping|high knee|jumping jack|jog|run|walk|walking|brisk|power walk|sprint|battle rope|shadow box)/i.test(e.name) && !/lunge/i.test(e.name))
