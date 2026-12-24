import { useEffect, useRef, useState } from 'react'
import artMap from '../data/artMap.json'

const MAP = artMap as Record<string, string>
export const artSlug = (name: string): string | undefined => MAP[name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()]

const cache = new Map<string, Promise<string[]>>()
const frames = (slug: string): Promise<string[]> => {
  let p = cache.get(slug)
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}art/${slug}.txt`).then(async (r) => {
      if (!r.ok) throw new Error('no drawing')
      return (await r.text()).split('\n').map((l) => l.trim()).filter(Boolean)
    })
    p.catch(() => cache.delete(slug))
    cache.set(slug, p)
  }
  return p
}

/**
 * The line-drawn figure doing the movement. The drawings are frames of one repetition; they are cross-faded forwards
 * and back. `still` shows the first frame only. Nothing is shown when there is no drawing for this exact exercise.
 */
export default function ExerciseArt({ name, size = 180, still }: { name: string; size?: number; still?: boolean }) {
  const slug = artSlug(name)
  const [paths, setPaths] = useState<string[]>([])
  const [box, setBox] = useState('0 0 512 512')
  const group = useRef<SVGGElement>(null)
  useEffect(() => {
    let on = true
    setPaths([])
    if (slug && typeof fetch === 'function') frames(slug).then((f) => on && setPaths(still ? f.slice(0, 1) : f)).catch(() => {})
    return () => {
      on = false
    }
  }, [slug, still])
  useEffect(() => {
    const b = paths.length ? group.current?.getBBox?.() : undefined
    if (b && b.width > 0) setBox(`${b.x - 8} ${b.y - 8} ${b.width + 16} ${b.height + 16}`)
  }, [paths])
  if (!slug || !paths.length) return null
  return (
    <svg className={`ex-art frames-${paths.length}`} width={size} height={size} viewBox={box} role="img" aria-label={`${name} movement`}>
      <g ref={group}>
        {paths.map((d, i) => (
          <path key={i} className={`f${i + 1}`} d={d} fillRule="evenodd" />
        ))}
      </g>
    </svg>
  )
}
