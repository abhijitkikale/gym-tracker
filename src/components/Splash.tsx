import { useEffect, useRef, useState } from 'react'
import splashUrl from '../assets/splash.webp'

const FADE_MS = 250

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Full-screen cover shown on every fresh launch. Any tap, Enter or Space enters the app. */
export default function Splash({ onEnter }: { onEnter: () => void }) {
  const [ready, setReady] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const leavingRef = useRef(false)
  const img = useRef<HTMLImageElement>(null)

  const enter = () => {
    if (leavingRef.current) return
    leavingRef.current = true
    if (prefersReducedMotion()) {
      onEnter()
      return
    }
    setLeaving(true)
    window.setTimeout(onEnter, FADE_MS)
  }

  // Enter/Space anywhere on the page enters the app.
  const enterRef = useRef(enter)
  enterRef.current = enter
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        enterRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Stay black until the poster is decoded, so it never flashes in half-painted.
  useEffect(() => {
    const el = img.current
    if (!el) return
    const show = () => setReady(true)
    if (el.complete && el.naturalWidth > 0) {
      if (typeof el.decode === 'function') el.decode().then(show, show)
      else show()
    }
  }, [])
  const onLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget
    if (typeof el.decode === 'function') el.decode().then(() => setReady(true), () => setReady(true))
    else setReady(true)
  }

  return (
    <div
      className={`splash${leaving ? ' splash-leaving' : ''}`}
      data-testid="splash"
      onClick={enter}
    >
      <div className="splash-col">
        <img
          ref={img}
          className={`splash-img${ready ? ' splash-img-ready' : ''}`}
          src={splashUrl}
          alt="Gym & Health Tracker. Stronger than yesterday."
          decoding="async"
          // lowercase: React 18 forwards unknown lowercase attributes to the DOM
          {...({ fetchpriority: 'high' } as Record<string, string>)}
          draggable={false}
          onLoad={onLoad}
          onError={() => setReady(true)}
        />
        <button type="button" className="splash-start" autoFocus onClick={enter}>
          Tap to start
        </button>
        <p className="splash-note">Your data stays on this phone.</p>
      </div>
    </div>
  )
}
