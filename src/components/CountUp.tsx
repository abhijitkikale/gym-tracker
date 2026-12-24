import { useEffect, useState } from 'react'

const still = () => typeof window === 'undefined' || !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** A number that rolls up from zero when it appears. */
export default function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(() => (still() ? value : 0))
  useEffect(() => {
    if (still() || value === 0) return setShown(value)
    const t0 = performance.now()
    let frame = requestAnimationFrame(function step(t) {
      const k = Math.min(1, (t - t0) / 900)
      setShown(Math.round(value * (1 - (1 - k) ** 3)))
      if (k < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <>{shown.toLocaleString()}</>
}
