import { useEffect, useMemo, useState } from 'react'
import LineChart from '../components/LineChart'
import HeatBody from '../components/HeatBody'
import type { GymDb } from '../db/db'
import { listExercises } from '../db/exerciseRepo'
import type { Profile, SetEntry } from '../db/types'
import { toDateKey } from '../lib/dateKey'
import { GROUP_OPTIONS } from '../lib/groups'
import { groupStats, weeklyGroupVolume } from '../lib/progress'
import { kgToDisplay } from '../lib/units'

const GROUPS = GROUP_OPTIONS.map((g) => g.value).filter((v) => v !== 'all' && v !== 'cardio') as string[]
const LABEL = Object.fromEntries(GROUP_OPTIONS.map((g) => [g.value, g.label])) as Record<string, string>
const RANGES = [
  { key: 28, label: '4 weeks' },
  { key: 84, label: '12 weeks' },
]

/** Which drawn muscles each group colours. */
const GROUP_MUSCLES: Record<string, string[]> = {
  chest: ['chest'],
  back: ['lats', 'middle back', 'lower back', 'traps'],
  legs: ['quadriceps', 'hamstrings', 'calves', 'adductors', 'abductors'],
  shoulders: ['shoulders'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  core: ['abdominals'],
  glutes: ['glutes'],
  forearms: ['forearms'],
}

/** Muscle group view of training: volume, sets and days per group, with change against the period before. */
export default function MuscleProgress({ db, profile }: { db: GymDb; profile: Profile }) {
  const [sets, setSets] = useState<SetEntry[] | null>(null)
  const [groupById, setGroupById] = useState<Map<string, string>>(new Map())
  const [days, setDays] = useState(28)
  const [open, setOpen] = useState<string | null>(null)
  const unit = profile.weightUnit

  useEffect(() => {
    let on = true
    Promise.all([db.sets.where('profileId').equals(profile.id).toArray(), listExercises(db)])
      .then(([s, ex]) => {
        if (!on) return
        setSets(s)
        setGroupById(new Map(ex.map((e) => [e.id, e.group])))
      })
      .catch(() => on && setSets([]))
    return () => {
      on = false
    }
  }, [db, profile.id])

  const end = toDateKey(new Date())
  const groupOf = (id: string) => groupById.get(id)
  const stats = useMemo(() => (sets ? groupStats(sets, groupOf, GROUPS, end, days) : []), [sets, groupById, end, days]) // eslint-disable-line react-hooks/exhaustive-deps
  const max = Math.max(1, ...stats.map((s) => s.volumeKg))
  const total = stats.reduce((t, s) => t + s.sets, 0)
  const vol = (kg: number) => Math.round(kgToDisplay(kg, unit)).toLocaleString()

  const topSets = Math.max(1, ...stats.map((s) => s.sets))
  const levels = Object.fromEntries(stats.filter((s) => s.sets > 0).flatMap((s) => (GROUP_MUSCLES[s.group] ?? []).map((m) => [m, Math.max(1, Math.ceil((s.sets / topSets) * 4))])))

  if (!sets) return <p className="muted">Loading…</p>
  return (
    <div className="muscle-progress">
      <div role="group" aria-label="Muscle period" className="seg">
        {RANGES.map((r) => (
          <button type="button" key={r.key} aria-pressed={days === r.key} onClick={() => setDays(r.key)}>
            {r.label}
          </button>
        ))}
      </div>
      {total === 0 && <p className="empty">No workouts logged in this period yet. Finish a workout and your muscle groups appear here.</p>}
      {total > 0 && (
        <section className="card heat-card" aria-label="Body heat map">
          <HeatBody levels={levels} />
          <p className="heat-key">
            <span>Less</span>
            <i className="mf-lv1" />
            <i className="mf-lv2" />
            <i className="mf-lv3" />
            <i className="mf-lv4" />
            <span>Most sets</span>
          </p>
        </section>
      )}
      <ul className="item-list muscle-list">
        {[...stats]
          .sort((a, b) => b.volumeKg - a.volumeKg)
          .map((s) => (
            <li key={s.group} className={s.sets === 0 ? 'muscle-idle' : undefined}>
              <button type="button" className="muscle-row" aria-expanded={open === s.group} aria-label={`${LABEL[s.group]} progress`} onClick={() => setOpen(open === s.group ? null : s.group)}>
                <span className="muscle-top">
                  <strong>{LABEL[s.group]}</strong>
                  <span className="muted">
                    {s.sets === 0 ? 'Not trained' : `${s.sets} ${s.sets === 1 ? 'set' : 'sets'} · ${s.days} ${s.days === 1 ? 'day' : 'days'} · ${vol(s.volumeKg)} ${unit}`}
                  </span>
                  {s.changePct !== null && s.sets > 0 && (
                    <span className={s.changePct >= 0 ? 'delta-up' : 'delta-down'}>{`${s.changePct >= 0 ? '▲' : '▼'} ${Math.abs(s.changePct)}%`}</span>
                  )}
                </span>
                <span className="muscle-bar" aria-hidden="true">
                  <span style={{ width: `${Math.round((s.volumeKg / max) * 100)}%` }} />
                </span>
              </button>
              {open === s.group && (
                <div className="muscle-detail">
                  <LineChart points={weeklyGroupVolume(sets, groupOf, s.group, end, 8).map((p) => ({ date: p.date, value: Math.round(kgToDisplay(p.value, unit)) }))} label={`${LABEL[s.group]} weekly volume chart`} showDates />
                  <p className="muted hint">{`Weekly ${LABEL[s.group].toLowerCase()} volume in ${unit}, last 8 weeks.${s.lastDate ? ` Last trained ${s.lastDate}.` : ''}`}</p>
                </div>
              )}
            </li>
          ))}
      </ul>
      <p className="muted hint">{`Volume is weight × reps of working sets. Change compares with the ${days / 7} weeks before.`}</p>
    </div>
  )
}
