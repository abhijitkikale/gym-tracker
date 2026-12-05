export type LatLon = [number, number]

export interface Fix {
  lat: number
  lon: number
  /** accuracy radius in metres */
  accuracy: number
}

export interface Track {
  /** Each segment is a run of points joined by lines; a break starts a new one. */
  segments: LatLon[][]
  distanceM: number
}

export const MAX_ACCURACY_M = 50
export const MIN_MOVE_M = 3
export const MAX_ROUTE_POINTS = 200

export const emptyTrack = (): Track => ({ segments: [[]], distanceM: 0 })

/** Great-circle distance in metres. */
export function haversine(a: LatLon, b: LatLon): number {
  const R = 6371000
  const rad = Math.PI / 180
  const dLat = (b[0] - a[0]) * rad
  const dLon = (b[1] - a[1]) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Adds a fix, ignoring low-accuracy points and moves under 3 m. Returns a new track. */
export function addFix(track: Track, fix: Fix): Track {
  if (!(fix.accuracy <= MAX_ACCURACY_M)) return track
  const p: LatLon = [fix.lat, fix.lon]
  const segs = track.segments.map((s) => s.slice())
  const seg = segs[segs.length - 1]
  const last = seg[seg.length - 1]
  if (!last) {
    seg.push(p)
    return { segments: segs, distanceM: track.distanceM }
  }
  const d = haversine(last, p)
  if (d < MIN_MOVE_M) return track
  seg.push(p)
  return { segments: segs, distanceM: track.distanceM + d }
}

/** Starts a new segment so the next fix is not joined to the previous one (no gap distance). */
export function breakSegment(track: Track): Track {
  const last = track.segments[track.segments.length - 1]
  if (!last.length) return track
  return { ...track, segments: [...track.segments, []] }
}

export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`
}

/** Average pace as `m:ss /km`, or `--` when there is no distance yet. */
export function formatPace(ms: number, km: number): string {
  if (!(km >= 0.01) || !(ms > 0)) return '--'
  const secPerKm = Math.round(ms / 1000 / km)
  return `${Math.floor(secPerKm / 60)}:${String(secPerKm % 60).padStart(2, '0')} /km`
}

/** Flattens the segments to at most `max` evenly spaced points (first and last kept), 5 decimals. */
export function sampleRoute(segments: LatLon[][], max = MAX_ROUTE_POINTS): LatLon[] {
  const all = segments.flat()
  const pick =
    all.length <= max ? all : Array.from({ length: max }, (_, i) => all[Math.round((i * (all.length - 1)) / (max - 1))])
  const r = (n: number) => Math.round(n * 1e5) / 1e5
  return pick.map(([a, b]) => [r(a), r(b)])
}

/** SVG polyline point strings (one per segment) fitted into a w x h box with padding, aspect kept. */
export function routeToPolylines(segments: LatLon[][], w: number, h: number, pad = 8): string[] {
  const pts = segments.flat()
  if (!pts.length) return []
  const lat0 = pts.reduce((s, p) => s + p[0], 0) / pts.length
  const kx = Math.cos((lat0 * Math.PI) / 180)
  const xs = pts.map((p) => p[1] * kx)
  const ys = pts.map((p) => -p[0])
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
  const span = Math.max(maxX - minX, maxY - minY) || 1
  const scale = (Math.min(w, h) - 2 * pad) / span
  const ox = (w - (maxX - minX) * scale) / 2
  const oy = (h - (maxY - minY) * scale) / 2
  return segments
    .filter((s) => s.length)
    .map((s) =>
      s
        .map((p) => `${(ox + (p[1] * kx - minX) * scale).toFixed(1)},${(oy + (-p[0] - minY) * scale).toFixed(1)}`)
        .join(' '),
    )
}
