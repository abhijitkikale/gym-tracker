import { useEffect, useState } from 'react'
import { listReadings } from '../db/bodyRepo'
import type { GymDb } from '../db/db'
import type { Profile } from '../db/types'
import { dueReminders, readReminders } from '../lib/reminders'
import { trainedDates } from '../lib/weekStats'
import { toDateKey } from '../lib/dateKey'

/** In-app reminders for Today (shown only when switched on in Profile). */
export default function ReminderCard({ db, profile }: { db: GymDb; profile: Profile }) {
  const [messages, setMessages] = useState<string[]>([])
  const r = readReminders(profile)
  useEffect(() => {
    let cancelled = false
    if (!r.workout && !r.weight) return
    Promise.all([trainedDates(db, profile.id), listReadings(db, profile.id, 'weight')])
      .then(([dates, readings]) => {
        if (cancelled) return
        const now = new Date()
        const last = readings.map((x) => x.date).sort().pop()
        setMessages(dueReminders(r, { now, trainedToday: dates.has(toDateKey(now)), lastWeightDate: last }))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, profile.id, profile.reminders])
  if (!messages.length) return null
  return (
    <section className="card" aria-label="Reminders">
      <h2>Reminders</h2>
      {messages.map((m) => (
        <p key={m}>{m}</p>
      ))}
    </section>
  )
}
