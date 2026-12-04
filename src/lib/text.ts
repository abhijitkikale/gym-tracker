/** Sentence case for display: first letter upper, rest unchanged. */
export const sentence = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)
