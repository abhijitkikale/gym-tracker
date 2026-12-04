import { PhotoHead } from '../components/Photo'
import { photos } from '../assets/photos'
import { useCallback, useEffect, useState } from 'react'
import BodyFigure, { type FigureItem } from '../components/BodyFigure'
import ScaleSheet from '../components/ScaleSheet'
import { addReading, deleteReading, getGoal, listReadings, saveReadingForDate, setGoal, updateReading } from '../db/bodyRepo'
import type { GymDb } from '../db/db'
import type { BodyReading, Profile } from '../db/types'
import { BODY_PARTS, type BodyPart, type ReadingKey } from '../lib/bodyParts'
import { toDateKey } from '../lib/dateKey'
import { cmToDisplay, displayToCm, displayToKg, kgToDisplay } from '../lib/units'
import { parsePositive } from '../lib/validate'

const VITALS: { key: ReadingKey; label: string }[] = [
  { key: 'weight', label: 'Weight' },
  { key: 'bodyFat', label: 'Body fat' },
  { key: 'leanMass', label: 'Lean muscle' },
]

const labelOf = (key: ReadingKey): string =>
  BODY_PARTS.find((p) => p.key === key)?.label ?? VITALS.find((v) => v.key === key)!.label

const isPart = (key: ReadingKey): key is BodyPart => BODY_PARTS.some((p) => p.key === key)

interface Conv {
  unit: string
  toDisplay: (stored: number) => number
  toStored: (shown: number) => number
}

function convFor(key: ReadingKey, p: Profile): Conv {
  if (isPart(key)) {
    return {
      unit: p.lengthUnit,
      toDisplay: (v) => cmToDisplay(v, p.lengthUnit),
      toStored: (v) => displayToCm(v, p.lengthUnit),
    }
  }
  if (key === 'bodyFat') return { unit: '%', toDisplay: (v) => v, toStored: (v) => v }
  return {
    unit: p.weightUnit,
    toDisplay: (v) => kgToDisplay(v, p.weightUnit),
    toStored: (v) => displayToKg(v, p.weightUnit),
  }
}

interface SheetProps {
  db: GymDb
  profile: Profile
  part: ReadingKey
  onClose: () => void
  onChanged: () => void
}

function HistorySheet({ db, profile, part, onClose, onChanged }: SheetProps) {
  const conv = convFor(part, profile)
  const label = labelOf(part)
  const [rows, setRows] = useState<BodyReading[]>([])
  const [goal, setGoalValue] = useState<number | null>(null)
  const [goalText, setGoalText] = useState('')
  const [editId, setEditId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [date, setDate] = useState(() => toDateKey(new Date()))
  const [valueText, setValueText] = useState('')
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    const [r, g] = await Promise.all([listReadings(db, profile.id, part), getGoal(db, profile.id, part)])
    setRows(r.slice().reverse())
    setGoalValue(g)
  }, [db, profile.id, part])

  useEffect(() => {
    let cancelled = false
    Promise.all([listReadings(db, profile.id, part), getGoal(db, profile.id, part)])
      .then(([r, g]) => {
        if (cancelled) return
        setRows(r.slice().reverse())
        setGoalValue(g)
        setGoalText(g === null ? '' : String(convFor(part, profile).toDisplay(g)))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, profile, part])

  const parse = (text: string): number | null => {
    const shown = parsePositive(text, 1_000_000)
    if (shown === null) return null
    const stored = conv.toStored(shown)
    const max = part === 'bodyFat' ? 100 : 1000
    return stored > 0 && stored <= max ? stored : null
  }

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn()
      await reload()
      onChanged()
    } catch {
      setError('Could not save. Check the value.')
    }
  }

  const saveGoal = async () => {
    setError('')
    if (goalText.trim() === '') {
      await run(() => setGoal(db, profile.id, part, null))
      return
    }
    if (goal !== null && goalText.trim() === String(conv.toDisplay(goal))) return
    const stored = parse(goalText)
    if (stored === null) return setError('Enter a valid goal.')
    await run(() => setGoal(db, profile.id, part, stored))
  }

  const add = async () => {
    setError('')
    const stored = parse(valueText)
    if (stored === null) return setError('Enter a valid value.')
    if (!date) return setError('Pick a date.')
    await run(async () => {
      await addReading(db, profile.id, part, date, stored)
      setValueText('')
    })
  }

  const startEdit = (r: BodyReading) => {
    setError('')
    setConfirmId(null)
    setEditId(r.id)
    setEditText(String(conv.toDisplay(r.value)))
  }

  const saveEdit = async (r: BodyReading) => {
    setError('')
    if (editText.trim() === String(conv.toDisplay(r.value))) {
      setEditId(null)
      return
    }
    const stored = parse(editText)
    if (stored === null) return setError('Enter a valid value.')
    await run(async () => {
      await updateReading(db, r.id, { value: stored })
      setEditId(null)
    })
  }

  return (
    <div role="dialog" aria-label={`${label} history`} className="body-sheet">
      <div className="sheet-head">
        <h2>{label}</h2>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {isPart(part) && (
        <div>
          <label>
            Goal
            <input
              inputMode="decimal"
              value={goalText}
              onChange={(e) => setGoalText(e.target.value)}
              placeholder={goal === null ? 'None' : ''}
            />
          </label>{' '}
          {conv.unit}{' '}
          <button type="button" onClick={saveGoal}>
            Save goal
          </button>
        </div>
      )}
      <div>
        <label>
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>{' '}
        <label>
          Value
          <input inputMode="decimal" value={valueText} onChange={(e) => setValueText(e.target.value)} />
        </label>{' '}
        {conv.unit}{' '}
        <button type="button" onClick={add}>
          Add reading
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="muted">No readings yet</p>
      ) : (
        <ul className="sheet-list">
          {rows.map((r) => (
            <li key={r.id}>
              <span>{r.date}</span>{' '}
              {editId === r.id ? (
                <>
                  <input
                    aria-label="Edit value"
                    inputMode="decimal"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                  />
                  <button type="button" aria-label="Save reading" onClick={() => saveEdit(r)}>
                    Save
                  </button>
                  <button type="button" onClick={() => setEditId(null)}>
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <strong>
                    {conv.toDisplay(r.value)} {conv.unit}
                  </strong>{' '}
                  <button type="button" aria-label={`Edit reading ${r.date}`} onClick={() => startEdit(r)}>
                    Edit
                  </button>
                  {confirmId === r.id ? (
                    <>
                      <span>Delete?</span>
                      <button
                        type="button"
                        onClick={() =>
                          run(async () => {
                            await deleteReading(db, r.id)
                            setConfirmId(null)
                          })
                        }
                      >
                        Yes
                      </button>
                      <button type="button" onClick={() => setConfirmId(null)}>
                        No
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Delete reading ${r.date}`}
                      onClick={() => {
                        setEditId(null)
                        setConfirmId(r.id)
                      }}
                    >
                      Delete
                    </button>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function BodyScreen({ db, profile, onBack }: { db: GymDb; profile: Profile; onBack: () => void }) {
  const [latest, setLatest] = useState<Record<string, number | null>>({})
  const [goals, setGoals] = useState<Record<string, number | null>>({})
  const [open, setOpen] = useState<ReadingKey | null>(null)
  const [version, setVersion] = useState(0)
  const [weighing, setWeighing] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const [readings, goalRows] = await Promise.all([
        db.bodyReadings.where('profileId').equals(profile.id).toArray(),
        db.bodyGoals.where('profileId').equals(profile.id).toArray(),
      ])
      const best: Record<string, BodyReading> = {}
      for (const r of readings) {
        const cur = best[r.part]
        if (!cur || r.date >= cur.date) best[r.part] = r
      }
      if (cancelled) return
      setLatest(Object.fromEntries(Object.entries(best).map(([k, r]) => [k, r.value])))
      setGoals(Object.fromEntries(goalRows.map((g) => [g.part, g.value])))
    })().catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, profile.id, version])

  const items: FigureItem[] = BODY_PARTS.map((p) => ({
    key: p.key,
    latestCm: latest[p.key] ?? null,
    goalCm: goals[p.key] ?? null,
  }))

  return (
    <section className="gym body-screen">
      <button type="button" onClick={onBack}>
        Back
      </button>
      <PhotoHead src={photos.bannerRack}>
        <h1>Body sizes</h1>
      </PhotoHead>
      <div className="card body-vitals">
        {VITALS.map((v) => {
          const c = convFor(v.key, profile)
          const val = latest[v.key]
          const shown = val == null ? '--' : `${c.toDisplay(val)} ${c.unit}`
          return (
            <button key={v.key} type="button" aria-label={`${v.label} ${shown}`} onClick={() => setOpen(v.key)}>
              <span className="chip-name">{v.label}</span> <span className="chip-size">{shown}</span>
            </button>
          )
        })}
        <button type="button" onClick={() => setWeighing(true)}>
          Weigh with scale
        </button>
      </div>
      <BodyFigure
        sex={profile.sex}
        unit={profile.lengthUnit}
        toleranceCm={profile.toleranceCm}
        items={items}
        onSelect={setOpen}
      />
      {weighing && (
        <ScaleSheet
          unit={profile.weightUnit}
          onClose={() => setWeighing(false)}
          onSave={async (kg) => {
            await saveReadingForDate(db, profile.id, 'weight', toDateKey(new Date()), kg)
            setVersion((n) => n + 1)
          }}
        />
      )}
      {open && (
        <HistorySheet
          key={open}
          db={db}
          profile={profile}
          part={open}
          onClose={() => setOpen(null)}
          onChanged={() => setVersion((n) => n + 1)}
        />
      )}
    </section>
  )
}
