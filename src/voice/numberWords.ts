const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
}
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
}

type Parsed = { value: number; end: number }

const has = (o: Record<string, number>, w: string | undefined): w is string =>
  w !== undefined && Object.prototype.hasOwnProperty.call(o, w)

// Parses 0-99 starting at words[i]; allowZero is false after "hundred".
function below100(words: string[], i: number, allowZero: boolean): Parsed | null {
  const w = words[i]
  if (has(TENS, w)) {
    const next = words[i + 1]
    if (has(UNITS, next) && UNITS[next] >= 1 && UNITS[next] <= 9) {
      return { value: TENS[w] + UNITS[next], end: i + 2 }
    }
    return { value: TENS[w], end: i + 1 }
  }
  if (has(UNITS, w) && (allowZero || UNITS[w] > 0)) return { value: UNITS[w], end: i + 1 }
  return null
}

// Parses 0-999 starting at words[i].
function integer(words: string[], i: number): Parsed | null {
  const w = words[i]
  let hundreds: Parsed | null = null
  if (has(UNITS, w) && UNITS[w] >= 1 && UNITS[w] <= 9 && words[i + 1] === 'hundred') {
    hundreds = { value: UNITS[w] * 100, end: i + 2 }
  } else if (w === 'hundred') {
    hundreds = { value: 100, end: i + 1 }
  }
  if (!hundreds) return below100(words, i, true)
  let j = hundreds.end
  if (words[j] === 'and' && below100(words, j + 1, false)) j += 1
  const rest = below100(words, j, false)
  return rest ? { value: hundreds.value + rest.value, end: rest.end } : hundreds
}

const isDigitWord = (w: string | undefined): w is string =>
  has(UNITS, w) && UNITS[w] <= 9

/**
 * Replaces spoken number words (0-999, with "point" decimals) by digits inside a sentence.
 * Other words, spacing and punctuation are left untouched.
 */
export function wordsToNumber(text: string): string {
  // Alternating [word, separator, word, ...]; separators are whitespace runs or hyphens.
  const parts = text.split(/(\s+|-)/)
  const words = parts.filter((_, idx) => idx % 2 === 0)
  const lower = words.map((w) => w.toLowerCase())
  const sep = (k: number): string => parts[2 * k + 1] ?? ''
  let out = ''
  let i = 0
  while (i < words.length) {
    const num = integer(lower, i)
    if (!num) {
      out += words[i] + sep(i)
      i += 1
      continue
    }
    let str = String(num.value)
    let end = num.end
    if (lower[end] === 'point' && isDigitWord(lower[end + 1])) {
      let digits = ''
      let k = end + 1
      while (isDigitWord(lower[k])) {
        digits += UNITS[lower[k]]
        k += 1
      }
      str += '.' + digits
      end = k
    }
    out += str + sep(end - 1)
    i = end
  }
  return out
}
