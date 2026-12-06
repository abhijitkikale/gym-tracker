import { useEffect, useState } from 'react'
import type { GymDb } from '../db/db'
import { updateProfile } from '../db/profileRepo'
import type { Profile } from '../db/types'
import { tiles } from '../lib/analytics'
import { toDateKey } from '../lib/dateKey'
import { LANGUAGES, t } from '../lib/i18n'
import { DAY_LABELS, readReminders } from '../lib/reminders'
import { kgToDisplay } from '../lib/units'
import { trainedDates, weeksInARow } from '../lib/weekStats'

interface Props {
  db: GymDb
  profile: Profile
  onBack: () => void
  onProfileChange: (p: Profile) => void
  onRunWizard?: () => void
}

/** Profile: lifetime stats, name, appearance, language and in-app reminders. */
export default function ProfileScreen({ db, profile, onBack, onProfileChange, onRunWizard }: Props) {
  const lang = profile.language ?? 'en'
  const [name, setName] = useState(profile.name)
  const [stats, setStats] = useState<{ workouts: number; volumeKg: number; records: number; streak: number } | null>(null)
  const reminders = readReminders(profile)
  const unit = profile.weightUnit

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const [sets, cardio, dates] = await Promise.all([db.sets.where('profileId').equals(profile.id).toArray(), db.cardio.where('profileId').equals(profile.id).toArray(), trainedDates(db, profile.id)])
      const today = toDateKey(new Date())
      const life = tiles(sets, cardio, 'all', today)
      if (!cancelled) setStats({ ...life, streak: weeksInARow(dates, today, profile.weeklyTarget && profile.weeklyTarget > 0 ? profile.weeklyTarget : 1) })
    })().catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, profile.id, profile.weeklyTarget])

  const save = async (patch: Partial<Omit<Profile, 'id'>>) => onProfileChange(await updateProfile(db, patch))
  const setReminders = (patch: Partial<typeof reminders>) => save({ reminders: { ...reminders, ...patch } })

  return (
    <section className="gym profile-screen">
      <button type="button" onClick={onBack}>
        Back
      </button>
      <h1>{t('profile.title', lang)}</h1>

      <section className="card" aria-label="Lifetime">
        <h2>{t('profile.lifetime', lang)}</h2>
        {stats && (
          <ul className="sheet-list">
            <li>Workouts: {stats.workouts}</li>
            <li>
              Volume lifted: {Math.round(kgToDisplay(stats.volumeKg, unit))} {unit}
            </li>
            <li>Records: {stats.records}</li>
            <li>Week streak: {stats.streak}</li>
          </ul>
        )}
      </section>

      <section className="card" aria-label="About you">
        <label className="wide">
          {t('profile.name', lang)}
          <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name.trim() !== profile.name && void save({ name: name.trim() })} />
        </label>
        {onRunWizard && (
          <button type="button" onClick={onRunWizard}>
            Run the set-up guide again
          </button>
        )}
      </section>

      <section className="card" aria-label="Appearance">
        <h2>{t('profile.appearance', lang)}</h2>
        <label className="wide">
          {t('profile.theme', lang)}
          <select value={profile.theme ?? 'dark'} onChange={(e) => void save({ theme: e.target.value as 'dark' | 'light' })}>
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </label>
        <label className="wide">
          {t('profile.language', lang)}
          <select value={lang} onChange={(e) => void save({ language: e.target.value })}>
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <p className="muted hint">More languages can be added later.</p>
      </section>

      <section className="card" aria-label="Reminders settings">
        <h2>{t('profile.reminders', lang)}</h2>
        <label>
          <input type="checkbox" checked={reminders.workout} onChange={(e) => void setReminders({ workout: e.target.checked })} /> Remind me on training days
        </label>
        {reminders.workout && (
          <div className="chip-row" role="group" aria-label="Training days">
            {DAY_LABELS.map((d, i) => (
              <button
                key={d}
                type="button"
                aria-pressed={reminders.days.includes(i)}
                className={reminders.days.includes(i) ? 'primary' : undefined}
                onClick={() => void setReminders({ days: reminders.days.includes(i) ? reminders.days.filter((x) => x !== i) : [...reminders.days, i].sort() })}
              >
                {d}
              </button>
            ))}
          </div>
        )}
        <label>
          <input type="checkbox" checked={reminders.weight} onChange={(e) => void setReminders({ weight: e.target.checked })} /> Remind me to log my weight weekly
        </label>
        <p className="muted hint">Reminders appear on the Today screen when you open the app. A web app cannot send notifications while it is closed.</p>
      </section>
    </section>
  )
}
