const PLAIN_DECIMAL = /^\d+(\.\d+)?$/

/** Parses a plain positive decimal (no signs, exponents, commas); null if invalid, zero or above max. */
export function parsePositive(input: string, max: number): number | null {
  const s = input.trim()
  if (!PLAIN_DECIMAL.test(s)) return null
  const n = Number(s)
  if (!Number.isFinite(n) || n <= 0 || n > max) return null
  return n
}
