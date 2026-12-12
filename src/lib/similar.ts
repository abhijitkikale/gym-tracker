import type { LibraryExercise } from '../data/libraryTypes'

const SYN: Record<string, string> = { db: 'dumbbell', bb: 'barbell', kb: 'kettlebell', ez: 'ez', pullups: 'pullup', pushups: 'pushup' }
const tokens = (s: string): Set<string> => {
  const out = new Set<string>()
  for (let w of s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/)) {
    if (!w) continue
    w = SYN[w] ?? w
    if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1)
    out.add(w)
  }
  return out
}

/** Library exercises whose names look like the typed name, best first. Used to warn before adding a duplicate. */
export function findSimilar(name: string, lib: LibraryExercise[], limit = 4): LibraryExercise[] {
  const t = tokens(name)
  if (t.size === 0 || name.trim().length < 3) return []
  return lib
    .map((e) => {
      const u = tokens(e.name)
      const inter = [...t].filter((x) => u.has(x)).length
      const score = inter / (t.size + u.size - inter)
      const covers = inter === t.size && t.size >= 2 // every typed word is in the library name
      return { e, score: covers ? Math.max(score, 0.6) : score }
    })
    .filter((x) => x.score >= 0.5)
    .sort((a, b) => b.score - a.score || a.e.name.length - b.e.name.length)
    .slice(0, limit)
    .map((x) => x.e)
}
