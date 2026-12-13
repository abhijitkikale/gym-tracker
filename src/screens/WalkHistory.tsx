import { useEffect, useState } from 'react'
import WalkMap from '../components/WalkMap'
import type { GymDb } from '../db/db'
import type { CardioEntry, Profile } from '../db/types'
import { niceDate } from '../components/ProgramSchedule'

interface Walk extends CardioEntry {
  mode: 'Walk' | 'Run'
}

const round1 = (n: number) => Math.round(n * 10) / 10

/** Every saved walk and run, newest first, with totals and the route on a map. */
export default function WalkHistory({ db, profile }: { db: GymDb; profile: Profile }) {
  const [walks, setWalks] = useState<Walk[] | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  useEffect(() => {
    let on = true
    ;(async () => {
      const [rows, ex] = await Promise.all([db.cardio.where('profileId').equals(profile.id).toArray(), db.exercises.toArray()])
      const kind = new Map<string, 'Walk' | 'Run'>()
      for (const e of ex) {
        const n = e.name.toLowerCase()
        if (n === 'walking' || n === 'walk') kind.set(e.id, 'Walk')
        else if (n === 'running' || n === 'run') kind.set(e.id, 'Run')
      }
      const list: Walk[] = []
      for (const r of rows) {
        const k = kind.get(r.exerciseId) ?? (r.routeSegments || r.route ? 'Walk' : undefined)
        if (k) list.push({ ...r, mode: k })
      }
      list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
      if (on) setWalks(list)
    })().catch(() => on && setWalks([]))
    return () => {
      on = false
    }
  }, [db, profile.id])

  if (!walks) return <p className="muted">Loading…</p>
  if (walks.length === 0) return <p className="muted">No walks or runs saved yet. Use More, then Walk tracker.</p>

  const km = walks.reduce((s, w) => s + (w.km ?? 0), 0)
  const mins = walks.reduce((s, w) => s + (w.minutes ?? 0), 0)
  return (
    <div className="walk-history">
      <section className="card" aria-label="Walk totals">
        <strong>{walks.length} {walks.length === 1 ? 'walk or run' : 'walks and runs'}</strong>
        <p className="muted">
          {round1(km)} km in {Math.round(mins)} minutes in total
        </p>
      </section>
      <ul className="sheet-list">
        {walks.map((w) => {
          const segs = w.routeSegments ?? (w.route ? [w.route] : [])
          const pace = w.km && w.minutes ? round1(w.minutes / w.km) : null
          return (
            <li key={w.id} className="card">
              <strong>
                {w.mode} · {niceDate(w.date)}
              </strong>
              <p className="muted">
                {w.km != null ? `${w.km} km` : 'Distance not recorded'}
                {w.minutes != null ? ` · ${round1(w.minutes)} min` : ''}
                {pace ? ` · ${pace} min per km` : ''}
              </p>
              {segs.length > 0 && (
                <>
                  <button type="button" aria-expanded={open === w.id} onClick={() => setOpen(open === w.id ? null : w.id)}>
                    {open === w.id ? 'Hide route' : 'View route'}
                  </button>
                  {open === w.id && <WalkMap segments={segs} fit />}
                </>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
