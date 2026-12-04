import type { ReactNode } from 'react'
import { DAILY_TILES } from '../assets/photos'

/** Day of the year (1-366) for a local date. */
export function dayOfYear(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 0)
  const diff = d.getTime() - start.getTime() + (start.getTimezoneOffset() - d.getTimezoneOffset()) * 60000
  return Math.floor(diff / 86400000)
}

/** One photo per day, stepping through the list as the year goes on. */
export function photoOfDay(d: Date, list: readonly string[] = DAILY_TILES): string {
  return list[dayOfYear(d) % list.length]
}

/** Decorative photo slice with a dark gradient so content around it stays legible. */
export function PhotoSlice({ src, className = '', children }: { src: string; className?: string; children?: ReactNode }) {
  return (
    <div className={`photo-slice ${className}`.trim()}>
      <img src={src} alt="" aria-hidden="true" loading="lazy" decoding="async" />
      {children}
    </div>
  )
}

/** Screen header with a photo behind the title; the overlay keeps the text readable. */
export function PhotoHead({ src, children, className = '' }: { src: string; children: ReactNode; className?: string }) {
  return (
    <div className={`photo-head ${className}`.trim()} style={{ backgroundImage: `url(${src})` }}>
      {children}
    </div>
  )
}
