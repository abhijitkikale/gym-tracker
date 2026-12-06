/** Our own exercise pictures, keyed by the starter row id (`chest-pec-fly`) or by library id with `lib:` written as `lib-`. */
const files = import.meta.glob('./exercises/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

const byKey = new Map<string, string>()
for (const [path, url] of Object.entries(files)) byKey.set(path.replace('./exercises/', '').replace('.webp', ''), url)

/** The picture for an exercise row id or library id, when we have one. */
export function exerciseImage(...ids: (string | undefined)[]): string | undefined {
  for (const id of ids) {
    if (!id) continue
    const hit = byKey.get(id.replace(/^lib:/, 'lib-'))
    if (hit) return hit
  }
  return undefined
}
