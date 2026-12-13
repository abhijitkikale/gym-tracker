import { useEffect, useState } from 'react'
import { boundsCentre, fitZoom, mapView, metresPerPixel, TILE, TILE_URL } from '../lib/mapTiles'
import type { LatLon } from '../lib/walkTracker'

/** Map size: as wide as the screen and about half as tall, so the route is easy to see. */
const mapSize = () => ({
  w: Math.max(240, Math.min(640, (typeof window === 'undefined' ? 375 : window.innerWidth) - 24)),
  h: Math.max(260, Math.min(720, Math.round((typeof window === 'undefined' ? 812 : window.innerHeight) * 0.56))),
})
function useMapSize() {
  const [size, setSize] = useState(mapSize)
  useEffect(() => {
    const on = () => setSize(mapSize())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return size
}

export interface RawFix {
  p: LatLon
  accuracy: number
  /** false when the tracker ignored it (too inaccurate) */
  used: boolean
}

interface Props {
  segments: LatLon[][]
  /** Every location the phone reported, so bad fixes can be seen. */
  raw?: RawFix[]
  /** Latest position with its accuracy radius in metres; the map follows it. */
  here?: { p: LatLon; accuracy: number } | null
  /** Fit the whole route (for the summary) instead of following the latest position. */
  fit?: boolean
}

/** Map pictures from OpenStreetMap with the route drawn over them. Works without the pictures (offline) too. */
export default function WalkMap({ segments, raw = [], here, fit }: Props) {
  const { w: MAP_W, h: MAP_H } = useMapSize()
  const all = segments.flat()
  const centrePoints = fit ? [...all, ...raw.map((r) => r.p)] : []
  const centre: LatLon | undefined = fit ? (centrePoints.length ? boundsCentre(centrePoints) : undefined) : here?.p ?? all[all.length - 1]
  if (!centre) {
    return (
      <div className="walk-map walk-map-wait" role="img" aria-label="Map" style={{ width: MAP_W, height: MAP_H }}>
        Waiting for GPS…
      </div>
    )
  }
  const z = fit ? fitZoom(centrePoints, MAP_W, MAP_H) : 17
  const v = mapView(centre, z, MAP_W, MAP_H)
  const line = (s: LatLon[]) => s.map((p) => { const q = v.project(p); return `${q.x.toFixed(1)},${q.y.toFixed(1)}` }).join(' ')
  const me = here ? v.project(here.p) : null
  const radius = here ? Math.min(120, here.accuracy / metresPerPixel(here.p[0], z)) : 0
  return (
    <div className="walk-map" role="img" aria-label="Map of your route" style={{ width: MAP_W, height: MAP_H }}>
      {v.tiles.map((t) => (
        <img key={t.key} src={TILE_URL(v.z, t.x, t.y)} alt="" width={TILE} height={TILE} draggable={false} style={{ left: t.px, top: t.py }} onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
      ))}
      <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} width={MAP_W} height={MAP_H} aria-hidden="true">
        {raw.slice(-300).map((r, i) => {
          const q = v.project(r.p)
          return <circle key={i} cx={q.x} cy={q.y} r={2.5} className={r.used ? 'raw-used' : 'raw-skipped'} />
        })}
        {segments.filter((s) => s.length > 1).map((s, i) => (
          <polyline key={i} points={line(s)} fill="none" stroke="#e11d2e" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {me && <circle cx={me.x} cy={me.y} r={Math.max(radius, 6)} className="here-ring" />}
        {me && <circle cx={me.x} cy={me.y} r={6} className="here-dot" />}
      </svg>
      <span className="walk-map-credit">© OpenStreetMap contributors</span>
    </div>
  )
}
