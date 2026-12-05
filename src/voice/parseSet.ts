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
const CARDINALS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
}

const NUM = String.raw`(\d+(?:\.\d+)?)`
const WEIGHT_WORDS = String.raw`kilograms?|kilogrammes?|kilos?|kgs?|pounds?|lbs?`
const TENS_WORDS = 'twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety'
const SET_PATTERNS: RegExp[] = [
  /\b(\d+)(?:st|nd|rd|th)\s+set\b/,
  new RegExp(String.raw`\b(${Object.keys(ORDINALS).join('|')})\s+set\b`),
  new RegExp(String.raw`\bset\s+(?:number\s+|no\.?\s+)?(\d+|${Object.keys(CARDINALS).join('|')})\b`),
]
const WEIGHT_RE = new RegExp(String.raw`(-)?${NUM}\s*(${WEIGHT_WORDS})\b`)
const REPS_RE = new RegExp(String.raw`(-)?${NUM}\s*(?:repetitions?|reps?|times?)\b`)
// A bare reps count joined to the weight: "20 kg for 12", "60 kilos x 10", "10 x 60 kilos".
const JOINER = String.raw`(?:for|into|by|and|at|with|times|x|\u00d7|\*)`
const REPS_AFTER_RE = new RegExp(String.raw`(?:^|\s)${JOINER}\s*(\d+)\s*$`)
const REPS_BEFORE_RE = new RegExp(String.raw`^\s*(\d+)\s*(?:into|by|times|x|\u00d7|\*)\s*$`)

const MAX_KG = 1000
const MAX_REPS = 200

interface Found {
  setNo?: number
  weight?: { value: number; unit: WeightUnit }
  reps?: number
  /** The only number left after the weight phrase, when there is no reps marker. */
  lone?: number
}

function analyse(text: string): Found {
  let s = text.toLowerCase().replace(/[,;]/g, ' ')
  // Speech-to-text sometimes glues words and digits together ("sixty10", "60kilos10reps").
  s = s.replace(/([a-z])(\d)/g, '$1 $2').replace(/(\d)(?!(?:st|nd|rd|th)\b)([a-z])/g, '$1 $2')

  const found: Found = {}
  for (const re of SET_PATTERNS) {
    const m = re.exec(s)
    if (m) {
      found.setNo = ORDINALS[m[1]] ?? CARDINALS[m[1]] ?? Number(m[1])
      s = s.replace(m[0], ' ')
      break
    }
  }

  // "one twenty five kilos" is 125; only read this way right before a weight word.
  s = s.replace(
    new RegExp(String.raw`\b(one|two)\s+((?:${TENS_WORDS})(?:[\s-]+(?:one|two|three|four|five|six|seven|eight|nine))?)(?=\s*(?:${WEIGHT_WORDS})\b)`, 'g'),
    (_, h: string, rest: string) => String(CARDINALS[h] * 100 + Number(wordsToNumber(rest))),
  )
  s = wordsToNumber(s)
    .replace(/(\d+)\s+point((?:\s+\d)+)/g, (_, i: string, d: string) => `${i}.${d.replace(/\s+/g, '')}`)
    .replace(/\s+/g, ' ')

  const repsM = REPS_RE.exec(s)
  if (repsM) {
    s = s.replace(repsM[0], ' ')
    found.reps = repsM[1] ? NaN : Number(repsM[2])
  }

  // A weight word is required; a missing or misheard unit is never guessed.
  const weightM = WEIGHT_RE.exec(s)
  if (weightM) {
    // Another number right before the weight ("60 10 kilos") is ambiguous.
    const stray = /\d\s*$/.test(s.slice(0, weightM.index))
    s = s.replace(weightM[0], ' ')
    found.weight = {
      value: weightM[1] || stray ? NaN : Number(weightM[2]),
      unit: /^(pound|lb)/.test(weightM[3]) ? 'lb' : 'kg',
    }
  }

  if (found.reps === undefined && found.weight) {
    const m = REPS_AFTER_RE.exec(s) ?? REPS_BEFORE_RE.exec(s)
    if (m) found.reps = Number(m[1])
    else {
      const nums = s.match(/\d+(?:\.\d+)?/g)
      if (nums?.length === 1) found.lone = Number(nums[0])
    }
  }
  return found
}

const validReps = (n: number | undefined): n is number =>
  n !== undefined && Number.isInteger(n) && n >= 1 && n <= MAX_REPS

function toKg(w: NonNullable<Found['weight']>): number | undefined {
  const kg = displayToKg(w.value, w.unit)
  return kg > 0 && kg <= MAX_KG ? kg : undefined
}

/** Parses a spoken set such as "first set sixty kilos ten reps". Returns null when unclear; never throws. */
export function parseSet(text: string, _unit: WeightUnit): ParsedSet | null {
  try {
    if (typeof text !== 'string') return null
    const f = analyse(text)
    const weightKg = f.weight && toKg(f.weight)
    if (!weightKg || !validReps(f.reps)) return null
    return f.setNo === undefined ? { weightKg, reps: f.reps } : { setNo: f.setNo, weightKg, reps: f.reps }
  } catch {
    return null
  }
}

/** Values that are clear in a phrase parseSet rejected, so the form can be prefilled. Never throws. */
export function parseSetHint(text: string, _unit: WeightUnit): { weightKg?: number; reps?: number } {
  try {
    if (typeof text !== 'string') return {}
    const f = analyse(text)
    const weightKg = f.weight && toKg(f.weight)
    const reps = f.reps ?? f.lone
    return { ...(weightKg ? { weightKg } : {}), ...(validReps(reps) ? { reps } : {}) }
  } catch {
    return {}
  }
}
