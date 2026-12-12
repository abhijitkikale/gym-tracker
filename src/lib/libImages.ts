import map from '../data/libImages.json'

const BASE = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/'
const folders = map as Record<string, string>

/** Start and end pictures from free-exercise-db (public domain) for a library id, when it has them. */
export function libImageUrls(libId?: string): string[] {
  const folder = libId ? folders[libId] : undefined
  return folder ? [`${BASE}${folder}/0.jpg`, `${BASE}${folder}/1.jpg`] : []
}
