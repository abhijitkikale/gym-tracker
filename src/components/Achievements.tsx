import { useEffect, useState } from 'react'
import type { GymDb } from '../db/db'
import type { Profile } from '../db/types'
import { awards, bests, type Award, type Best } from '../lib/awards'
import { kgToDisplay } from '../lib/units'
import Medal from './Medal'

const seenKey = (pid: string) => `gym.medals.${pid}`
const readSeen = (pid: string): string[] | null => {
  try {
    const v = JSON.parse(localStorage.getItem(seenKey(pid)) ?? 'null')
    return Array.isArray(v) ? v : null
  } catch {
    return null
  }
}
const writeSeen = (pid: string, ids: string[]) => {
  try {
    localStorage.setItem(seenKey(pid), JSON.stringify(ids))
  } catch {
    // private mode: the pop-up may show again
  }
}

async function load(db: GymDb, pid: string) {
  const [sets, cardio, exercises, routines, food] = await Promise.all([
    db.sets.where('profileId').equals(pid).toArray(),
    db.cardio.where('profileId').equals(pid).toArray(),
    db.exercises.toArray(),
    db.routines.where('profileId').equals(pid).count(),
    db.food.where('profileId').equals(pid).toArray(),
  ])
  return { list: awards(sets, cardio, { routines, meals: new Set(food.map((f) => f.date)).size }), records: bests(sets, exercises) }
}

/** The full-screen moment a medal is given: it spins in with rays and confetti, and the phone buzzes. */
function Celebration({ award, kicker, onClose }: { award: Award; kicker: string; onClose: () => void }) {
  useEffect(() => {
    try {
      navigator.vibrate?.([60, 60, 140])
    } catch {
      // no buzzing on this device
    }
  }, [award.id])
  return (
    <div className="unlock" role="dialog" aria-label={kicker}>
      <div className="confetti" aria-hidden="true">
        {Array.from({ length: 48 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 12) * 0.13}s` }} />
        ))}
      </div>
      <div key={award.id} className="unlock-medal">
        <span className="rays" aria-hidden="true" />
        <Medal id={award.id} size={230} />
      </div>
      <p className="unlock-kicker">{kicker}</p>
      <h2>{award.name}</h2>
      <p className="muted">{award.line}</p>
      <button type="button" className="primary" onClick={onClose}>
        Awesome!
      </button>
    </div>
  )
}

/** Pops up for medals earned since last time. `stamp` changes when something was logged, to look again. */
export function NewMedals({ db, profile, stamp }: { db: GymDb; profile: Profile; stamp?: string }) {
  const [queue, setQueue] = useState<Award[]>([])
  useEffect(() => {
    let on = true
    load(db, profile.id)
      .then(({ list }) => {
        if (!on) return
        const earned = list.filter((a) => a.earned)
        const seen = readSeen(profile.id)
        // Someone with a long history gets the welcome medal only; the rest go straight to the shelf.
        const fresh = seen ? earned.filter((a) => !seen.includes(a.id)).slice(-3) : earned.slice(0, 1)
        writeSeen(profile.id, earned.map((a) => a.id))
        if (fresh.length) setQueue((q) => [...q, ...fresh])
      })
      .catch(() => {})
    return () => {
      on = false
    }
  }, [db, profile.id, stamp])
  const a = queue[0]
  return a ? <Celebration award={a} kicker="New achievement unlocked" onClose={() => setQueue((q) => q.slice(1))} /> : null
}

/** Medal shelf with the full list of medals and personal records behind "See all". */
export default function Achievements({ db, profile }: { db: GymDb; profile: Profile }) {
  const [data, setData] = useState<{ list: Award[]; records: Best[] } | null>(null)
  const [open, setOpen] = useState(false)
  const [replay, setReplay] = useState<Award | null>(null)
  useEffect(() => {
    let on = true
    load(db, profile.id)
      .then((d) => on && setData(d))
      .catch(() => {})
    return () => {
      on = false
    }
  }, [db, profile.id])
  if (!data) return null
  const earned = data.list.filter((a) => a.earned)
  const next = data.list.find((a) => !a.earned)
  const shelf = [...earned.slice(-2), ...data.list.filter((a) => !a.earned)].slice(0, 4)
  const weight = (kg: number) => `${Math.round(kgToDisplay(kg, profile.weightUnit) * 10) / 10} ${profile.weightUnit}`
  return (
    <section className="card medal-shelf" aria-label="Achievements">
      <div className="shelf-head">
        <h2>Medals {earned.length}</h2>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? 'Close' : 'See all'}
        </button>
      </div>
      {!open && (
        <>
          <div className="shelf-row">
            {shelf.map((a) => (
              <figure key={a.id}>
                {a.earned ? (
                  <button type="button" className="medal-tap" aria-label={`Show ${a.name} medal`} onClick={() => setReplay(a)}>
                    <Medal id={a.id} />
                  </button>
                ) : (
                  <Medal id={a.id} locked />
                )}
                <figcaption>{a.name}</figcaption>
              </figure>
            ))}
          </div>
          {next && (
            <p className="muted hint">
              Next: {next.name} ({Math.floor(next.have)} of {next.target})
            </p>
          )}
        </>
      )}
      {open && (
        <>
          <div className="medal-grid">
            {data.list.map((a) => (
              <figure key={a.id} aria-label={`${a.name}${a.earned ? '' : ', locked'}`}>
                {a.earned ? (
                  <button type="button" className="medal-tap" aria-label={`Show ${a.name} medal`} onClick={() => setReplay(a)}>
                    <Medal id={a.id} />
                  </button>
                ) : (
                  <Medal id={a.id} locked />
                )}
                <figcaption>
                  <strong>{a.name}</strong>
                  <span className="muted">{a.earned ? a.line : `${Math.floor(a.have)} of ${a.target}`}</span>
                </figcaption>
              </figure>
            ))}
          </div>
          <h3>Personal records</h3>
          {data.records.length === 0 ? (
            <p className="muted">Log a set with weight to start your records.</p>
          ) : (
            <ul className="record-list">
              {data.records.map((r) => (
                <li key={r.exerciseId}>
                  <span>{r.name}</span>
                  <strong>
                    {weight(r.weightKg)} × {r.reps}
                  </strong>
                  <span className="muted">est. 1RM {weight(r.oneRm)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {replay && <Celebration award={replay} kicker="Your achievement" onClose={() => setReplay(null)} />}
    </section>
  )
}
