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
