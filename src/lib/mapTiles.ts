import type { LatLon } from './walkTracker'

export const TILE = 256
export const TILE_URL = (z: number, x: number, y: number) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`

/** World pixel position (at zoom z, 256 px tiles, Web Mercator). */
export function toWorld([lat, lon]: LatLon, z: number): { x: number; y: number } {
  const n = TILE * 2 ** z
  const s = Math.sin((Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI) / 180)
  return { x: ((lon + 180) / 360) * n, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n }
}

/** Metres covered by one pixel at this latitude and zoom. */
export const metresPerPixel = (lat: number, z: number): number => (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** z

/** Highest zoom (max 17) at which every point fits the w x h box with padding. */
export function fitZoom(points: LatLon[], w: number, h: number, pad = 24): number {
  for (let z = 17; z > 2; z--) {
    const p = points.map((q) => toWorld(q, z))
    const xs = p.map((q) => q.x)
    const ys = p.map((q) => q.y)
    if (Math.max(...xs) - Math.min(...xs) <= w - 2 * pad && Math.max(...ys) - Math.min(...ys) <= h - 2 * pad) return z
  }
  return 3
}

export interface MapView {
  z: number
  /** Top-left of the box in world pixels. */
  left: number
  top: number
  tiles: { x: number; y: number; key: string; px: number; py: number }[]
  project: (p: LatLon) => { x: number; y: number }
}

/** Tiles and a projection for a w x h box centred on `center` at zoom z. */
export function mapView(center: LatLon, z: number, w: number, h: number): MapView {
  const c = toWorld(center, z)
  const left = c.x - w / 2
  const top = c.y - h / 2
  const max = 2 ** z
  const tiles: MapView['tiles'] = []
  for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + h) / TILE); ty++) {
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + w) / TILE); tx++) {
      if (ty < 0 || ty >= max) continue
      const x = ((tx % max) + max) % max
      tiles.push({ x, y: ty, key: `${z}/${tx}/${ty}`, px: tx * TILE - left, py: ty * TILE - top })
    }
  }
  return { z, left, top, tiles, project: (p) => { const q = toWorld(p, z); return { x: q.x - left, y: q.y - top } } }
}

export const boundsCentre = (points: LatLon[]): LatLon => {
  const la = points.map((p) => p[0])
  const lo = points.map((p) => p[1])
  return [(Math.min(...la) + Math.max(...la)) / 2, (Math.min(...lo) + Math.max(...lo)) / 2]
}
