const pad = (n: number): string => String(n).padStart(2, '0')

/** Local calendar date as `YYYY-MM-DD` (never uses UTC). */
export const toDateKey = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
