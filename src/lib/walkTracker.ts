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

// ---- Active walk persistence: survives a screen lock, a killed page or a reload ----

export interface Gap {
  from: number
  to: number
}

export interface ActiveWalk extends Track {
  startedAt: number
  mode: 'Walking' | 'Running'
  gaps: Gap[]
  /** set while the page is hidden (screen off) */
  hiddenAt: number | null
  /** km the user typed in for the time the screen was off */
  manualKm: number
  /** last time anything was recorded; used as the start of a gap after a killed page */
  updatedAt: number
}

export const ACTIVE_WALK_KEY = 'gym.activeWalk'
export const MAX_PERSIST_POINTS = 1500
export const MIN_GAP_MS = 5000

export const newWalk = (mode: ActiveWalk['mode'], now: number): ActiveWalk => ({
  ...emptyTrack(),
  startedAt: now,
  mode,
  gaps: [],
  hiddenAt: null,
  manualKm: 0,
  updatedAt: now,
})

export const walkAddFix = (w: ActiveWalk, fix: Fix, now: number): ActiveWalk => ({ ...w, ...addFix(w, fix), updatedAt: now })

/** Screen went off: cut the line and remember when. */
export const markHidden = (w: ActiveWalk, now: number): ActiveWalk => ({
  ...w,
  ...breakSegment(w),
  hiddenAt: w.hiddenAt ?? now,
  updatedAt: w.hiddenAt ?? now,
})

/** Back again (or reopened after a kill): cut the line (no jump distance) and record the gap. Tiny blips are ignored. */
export function resumeWalk(w: ActiveWalk, now: number): { walk: ActiveWalk; gap: Gap | null } {
  const from = w.hiddenAt ?? w.updatedAt
  const base = { ...w, ...breakSegment(w), hiddenAt: null, updatedAt: now }
  if (now - from < MIN_GAP_MS) return { walk: base, gap: null }
  const gap = { from, to: now }
  return { walk: { ...base, gaps: [...w.gaps, gap] }, gap }
}

export const addManualKm = (w: ActiveWalk, km: number): ActiveWalk =>
  km > 0 && Number.isFinite(km) ? { ...w, manualKm: Math.round((w.manualKm + km) * 100) / 100 } : w

export const gapTotals = (w: ActiveWalk) => ({ count: w.gaps.length, ms: w.gaps.reduce((s, g) => s + (g.to - g.from), 0) })

/** Totals for the summary. The end is the given time (the last known activity when recovering a killed page). */
export function finishWalk(w: ActiveWalk, endAt: number) {
  const recordedKm = w.distanceM / 1000
  return { ms: Math.max(0, endAt - w.startedAt), recordedKm, manualKm: w.manualKm, km: recordedKm + w.manualKm, gaps: gapTotals(w), segments: w.segments }
}

/** Halves each segment (keeping the last point) until the route fits the cap. */
export function capRoute(segments: LatLon[][], max = MAX_PERSIST_POINTS): LatLon[][] {
  let segs = segments
  while (segs.reduce((n, s) => n + s.length, 0) > max) {
    segs = segs.map((s) => (s.length < 3 ? s : s.filter((_, i) => i % 2 === 0 || i === s.length - 1)))
    if (segs.every((s) => s.length < 3)) break
  }
  return segs
}

export function saveActive(w: ActiveWalk): void {
  try {
    localStorage.setItem(ACTIVE_WALK_KEY, JSON.stringify({ ...w, segments: capRoute(w.segments) }))
  } catch {
    // quota or private mode: keep tracking, just not persisted
  }
}

export function clearActive(): void {
  try {
    localStorage.removeItem(ACTIVE_WALK_KEY)
  } catch {
    // ignore
  }
}

/** The persisted walk, or null if there is none or the stored data is unusable. */
export function loadActive(): ActiveWalk | null {
  try {
    const raw = localStorage.getItem(ACTIVE_WALK_KEY)
    if (!raw) return null
    const w = JSON.parse(raw) as ActiveWalk
    const ok =
      w && Number.isFinite(w.startedAt) && Number.isFinite(w.updatedAt) && Number.isFinite(w.distanceM) &&
      (w.mode === 'Walking' || w.mode === 'Running') && Array.isArray(w.segments) && Array.isArray(w.gaps) &&
      w.segments.length > 0 && w.segments.every((s) => Array.isArray(s) && s.every((p) => Array.isArray(p) && p.length === 2))
    if (!ok) return null
    return { ...w, manualKm: Number.isFinite(w.manualKm) ? w.manualKm : 0, hiddenAt: Number.isFinite(w.hiddenAt) ? w.hiddenAt : null }
  } catch {
    return null
  }
}
