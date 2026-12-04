import { displayToKg, type WeightUnit } from '../lib/units'
import { wordsToNumber } from './numberWords'

export interface ParsedSet {
  setNo?: number
  weightKg: number
  reps: number
}

const ORDINALS: Record<string, number> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5,
  sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
}

const NUM = String.raw`(\d+(?:\.\d+)?)`
const SET_PATTERNS: RegExp[] = [
  /\b(\d+)(?:st|nd|rd|th)\s+set\b/,
  new RegExp(String.raw`\b(${Object.keys(ORDINALS).join('|')})\s+set\b`),
  /\bset\s+(?:number\s+|no\.?\s+)?(\d+)\b/,
]
const WEIGHT_RE = new RegExp(String.raw`(-)?${NUM}\s*(kilograms?|kilos?|kgs?|pounds?|lbs?)\b`)
const REPS_RE = new RegExp(String.raw`(-)?${NUM}\s*(?:repetitions?|reps?|times)\b`)

const MAX_KG = 1000
const MAX_REPS = 200

function parse(text: string): ParsedSet | null {
  let s = wordsToNumber(text.toLowerCase()).replace(/\s+/g, ' ')

  let setNo: number | undefined
  for (const re of SET_PATTERNS) {
    const m = re.exec(s)
    if (m) {
      setNo = ORDINALS[m[1]] ?? Number(m[1])
      s = s.replace(m[0], ' ')
      break
    }
  }

  const repsM = REPS_RE.exec(s)
  if (!repsM) return null
  s = s.replace(repsM[0], ' ')
  if (repsM[1]) return null
  const reps = Number(repsM[2])
  if (!Number.isInteger(reps) || reps < 1 || reps > MAX_REPS) return null

  // A weight word is required; a missing or misheard unit is never guessed.
  const weightM = WEIGHT_RE.exec(s)
  if (!weightM || weightM[1]) return null
  const weightUnit: WeightUnit = /^(pound|lb)/.test(weightM[3]) ? 'lb' : 'kg'

  const weightKg = displayToKg(Number(weightM[2]), weightUnit)
  if (!(weightKg > 0) || weightKg > MAX_KG) return null

  return setNo === undefined ? { weightKg, reps } : { setNo, weightKg, reps }
}

/** Parses a spoken set such as "first set sixty kilos ten reps". Returns null when unclear; never throws. */
export function parseSet(text: string, _unit: WeightUnit): ParsedSet | null {
  try {
    if (typeof text !== 'string') return null
    return parse(text)
  } catch {
    return null
  }
}
