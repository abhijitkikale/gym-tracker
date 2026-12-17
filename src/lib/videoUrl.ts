/** Accepts only YouTube links the user pastes; returns the cleaned https URL or null. */
export function parseVideoUrl(input: string): string | null {
  const text = input.trim()
  if (!text) return null
  let u: URL
  try {
    u = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
  } catch {
    return null
  }
  const host = u.hostname.replace(/^www\.|^m\./, '')
  if (!['youtube.com', 'youtu.be'].includes(host)) return null
  if (host === 'youtu.be' ? u.pathname.length < 2 : !/^\/(watch|shorts\/|embed\/|live\/|playlist)/.test(u.pathname)) return null
  u.protocol = 'https:'
  return u.toString()
}

export const youtubeSearchUrl = (name: string): string => `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} how to`)}`

const MW: Record<string, string> = {
  abdominals: 'abdominals', abductors: 'glutes', adductors: 'inner-thigh', biceps: 'biceps', calves: 'calves',
  chest: 'chest', forearms: 'forearms', glutes: 'glutes', hamstrings: 'hamstrings', lats: 'lats',
  'lower back': 'lower-back', 'middle back': 'traps-mid-back', neck: 'neck', quadriceps: 'quads',
  shoulders: 'shoulders', traps: 'traps', triceps: 'triceps',
}

/** Link to MuscleWiki's video list for a muscle (we link out, we do not copy their videos). */
export function muscleWikiUrl(muscle?: string): string {
  const slug = muscle ? MW[muscle] : undefined
  return `https://musclewiki.com/exercises${slug ? `/${slug}` : ''}`
}

const GROUP_MUSCLE: Record<string, string> = { core: 'abdominals', legs: 'quadriceps', back: 'lats' }
/** MuscleWiki link for an exercise: its main muscle when known, else its group. */
export function muscleWikiFor(muscle?: string, group?: string): string {
  return muscleWikiUrl(muscle ?? (group ? GROUP_MUSCLE[group] ?? group : undefined))
}

/** Opens the exercise's own MuscleWiki page: a "first result" search (their page addresses cannot be guessed from the name). */
export const muscleWikiSearchUrl = (name: string): string => `https://duckduckgo.com/?q=${encodeURIComponent(`!ducky site:musclewiki.com/exercise ${name}`)}`
