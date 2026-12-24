import { useEffect, useState } from 'react'
import type { GymDb } from '../db/db'
import type { CardioEntry, Profile, SetEntry } from '../db/types'
import { prEvents, weeklyReport } from '../lib/analytics'
import { toDateKey } from '../lib/dateKey'
import { addDays, parseKey } from '../lib/schedule'
import { kgToDisplay } from '../lib/units'
import CountUp from './CountUp'

const WEEKS = 12
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** This week's volume, sets and records, and a 12-week activity grid (darker = more sets that day). */
export default function ThisWeek({ db, profile }: { db: GymDb; profile: Profile }) {
  const [data, setData] = useState<{ sets: SetEntry[]; cardio: CardioEntry[] } | null>(null)
  useEffect(() => {
    let on = true
    Promise.all([db.sets.where('profileId').equals(profile.id).toArray(), db.cardio.where('profileId').equals(profile.id).toArray()])
      .then(([sets, cardio]) => on && setData({ sets, cardio }))
      .catch(() => {})
    return () => {
      on = false
    }
  }, [db, profile.id])
  if (!data) return null
  const today = toDateKey(new Date())
  const monday = addDays(today, -((parseKey(today).getDay() + 6) % 7))
  const report = weeklyReport(data.sets, data.cardio, today)
  const weekSets = data.sets.filter((s) => !s.warmup && s.date >= monday).length
  const records = prEvents(data.sets).filter((p) => p.date >= monday).length
  const perDay = new Map<string, number>()
  for (const s of data.sets) perDay.set(s.date, (perDay.get(s.date) ?? 0) + 1)
  for (const c of data.cardio) perDay.set(c.date, (perDay.get(c.date) ?? 0) + 3)
  const start = addDays(monday, -(WEEKS - 1) * 7)
  const level = (d: string) => {
    const n = perDay.get(d) ?? 0
    return n === 0 ? 0 : n < 8 ? 1 : n < 16 ? 2 : 3
  }
  return (
    <section className="card this-week" aria-label="This week">
      <h2>This week</h2>
      <div className="stat-tiles">
        <div>
          <span>Volume</span>
          <strong>
            <CountUp value={Math.round(kgToDisplay(report.volumeKg, profile.weightUnit))} />
          </strong>
          <span>{profile.weightUnit}</span>
        </div>
        <div>
          <span>Sets</span>
          <strong>
            <CountUp value={weekSets} />
          </strong>
          <span>done</span>
        </div>
        <div>
          <span>Records</span>
          <strong>
            <CountUp value={records} />
          </strong>
          <span>new</span>
        </div>
      </div>
      <div className="activity-wrap">
        <div className="act-months" aria-hidden="true">
          {Array.from({ length: WEEKS }, (_, w) => {
            const m = parseKey(addDays(start, w * 7 + 6)).getMonth()
            const prev = w > 0 ? parseKey(addDays(start, w * 7 - 1)).getMonth() : -1
            return <span key={w}>{m !== prev ? MONTHS[m] : ''}</span>
          })}
        </div>
        <div className="act-days" aria-hidden="true">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className="activity" role="img" aria-label={`Activity in the last ${WEEKS} weeks: ${[...perDay.keys()].filter((d) => d >= start).length} active days`}>
          {Array.from({ length: WEEKS * 7 }, (_, i) => {
            const d = addDays(start, i)
            return <i key={d} className={`lv${level(d)}${d === today ? ' today' : ''}${d > today ? ' future' : ''}`} />
          })}
        </div>
      </div>
      <p className="muted act-key">Darker to brighter red means more sets that day.</p>
    </section>
  )
}
