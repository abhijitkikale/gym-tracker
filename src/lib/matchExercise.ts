import type { Exercise } from '../db/types'

/**
 * Minimum score for a match to be returned.
 *
 * Score = 0.7 * (how well the spoken words are covered by the candidate)
 *       + 0.3 * (how well the candidate's words are covered by the spoken words),
 * where each word is credited by its edit-distance similarity (ignored below 0.7,
 * which allows about one typo in a 4 to 6 letter word but rejects unrelated words).
 *
 * 0.6 keeps a fully recognised but partial phrase ("bench" gives 0.7 + 0.3/4) and
 * single typos in full names (about 0.97), while unrelated input such as "banana"
 * scores 0 because no word reaches the 0.7 word similarity.
 */
export const MATCH_THRESHOLD = 0.6
const WORD_MIN_SIMILARITY = 0.7

const normalise = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const words = (s: string): string[] => (s ? s.split(' ') : [])

function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[b.length]
}

function wordSimilarity(a: string, b: string): number {
  if (a === b) return 1
  const sim = 1 - editDistance(a, b) / Math.max(a.length, b.length)
  return sim >= WORD_MIN_SIMILARITY ? sim : 0
}

/** Average over `from` of the best similarity to any word of `to`. */
function coverage(from: string[], to: string[]): number {
  if (!from.length) return 0
  let total = 0
  for (const w of from) total += Math.max(0, ...to.map((t) => wordSimilarity(w, t)))
  return total / from.length
}

/** Phrases an exercise can be called: full name, without the parenthetical, and the parenthetical alone. */
function aliases(name: string): string[][] {
  const out = [normalise(name)]
  const m = /^(.*?)\(([^)]*)\)(.*)$/.exec(name)
  if (m) out.push(normalise(`${m[1]} ${m[3]}`), normalise(m[2]))
  return out.filter(Boolean).map(words)
}

export interface ExerciseMatch {
  exercise: Exercise
  score: number
  /** Other candidates within AMBIGUITY_MARGIN of the top score (max 3); empty when the top match is clear. */
  alternatives: Exercise[]
}

/** Candidates scoring within this of the top score are reported as alternatives. */
export const AMBIGUITY_MARGIN = 0.05
const MAX_ALTERNATIVES = 3

/**
 * Ties are broken deterministically: higher score first, then the order of the `all` array
 * (the sort below is stable), never by name length.
 */
export function matchExercise(spoken: string, all: Exercise[]): ExerciseMatch | null {
  const said = words(normalise(spoken))
  if (!said.length) return null
  const scored: { exercise: Exercise; score: number }[] = []
  for (const exercise of all) {
    let score = 0
    for (const candidate of aliases(exercise.name)) {
      score = Math.max(score, 0.7 * coverage(said, candidate) + 0.3 * coverage(candidate, said))
    }
    if (score >= MATCH_THRESHOLD) scored.push({ exercise, score })
  }
  if (!scored.length) return null
  scored.sort((a, b) => b.score - a.score)
  const [top, ...rest] = scored
  const alternatives = rest
    .filter((c) => top.score - c.score <= AMBIGUITY_MARGIN)
    .slice(0, MAX_ALTERNATIVES)
    .map((c) => c.exercise)
  return { exercise: top.exercise, score: top.score, alternatives }
}
