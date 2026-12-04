import { PhotoHead } from '../components/Photo'
import { photos } from '../assets/photos'
import { useCallback, useEffect, useState } from 'react'
import LineChart from '../components/LineChart'
import type { GymDb } from '../db/db'
import {
  addHealth,
  addPeriod,
  deleteHealth,
  deletePeriod,
  listHealth,
  listPeriods,
  updateHealth,
  updatePeriod,
  type HealthKind,
} from '../db/healthRepo'
import type { HealthReading, PeriodEntry, Profile } from '../db/types'
import { toDateKey } from '../lib/dateKey'
import { mergeRanges, mgdlToMmol, mmolToMgdl, rangeStatus } from '../lib/ranges'
import { parsePositive } from '../lib/validate'

interface Field {
  key: string
  label: string
  metric: string
  unit: string
}

interface CardSpec {
  title: string
  kind: HealthKind
  fields: Field[]
  optional?: boolean
  /** converts sugar between stored mg/dL and the profile unit */
  sugar?: boolean
}

const CARDS: { heading?: string; spec: CardSpec }[] = [
  { heading: 'Blood sugar', spec: { title: 'Fasting sugar', kind: 'sugarFasting', sugar: true, fields: [{ key: 'mgdl', label: 'value', metric: 'fasting', unit: '' }] } },
  { spec: { title: 'After-meal sugar', kind: 'sugarPost', sugar: true, fields: [{ key: 'mgdl', label: 'value', metric: 'post', unit: '' }] } },
  { spec: { title: 'HbA1c', kind: 'hba1c', fields: [{ key: 'percent', label: 'value', metric: 'hba1c', unit: '%' }] } },
  {
    spec: {
      title: 'Blood pressure',
      kind: 'bp',
      fields: [
        { key: 'systolic', label: 'systolic', metric: 'systolic', unit: 'mmHg' },
        { key: 'diastolic', label: 'diastolic', metric: 'diastolic', unit: 'mmHg' },
        { key: 'pulse', label: 'pulse', metric: 'pulse', unit: 'bpm' },
      ],
    },
  },
  {
    spec: {
      title: 'Cholesterol',
      kind: 'chol',
      optional: true,
      fields: [
        { key: 'total', label: 'total', metric: 'total', unit: 'mg/dL' },
        { key: 'ldl', label: 'LDL', metric: 'ldl', unit: 'mg/dL' },
        { key: 'hdl', label: 'HDL', metric: 'hdl', unit: 'mg/dL' },
        { key: 'triglycerides', label: 'triglycerides', metric: 'triglycerides', unit: 'mg/dL' },
        { key: 'vldl', label: 'VLDL', metric: 'vldl', unit: 'mg/dL' },
        { key: 'nonHdl', label: 'non-HDL', metric: 'nonHdl', unit: 'mg/dL' },
      ],
    },
  },
]

const sugarUnitLabel = (p: Profile): string => (p.sugarUnit === 'mmol' ? 'mmol/L' : 'mg/dL')

function useConv(spec: CardSpec, profile: Profile) {
  const mmol = !!spec.sugar && profile.sugarUnit === 'mmol'
  return {
    unit: (f: Field): string => (spec.sugar ? sugarUnitLabel(profile) : f.unit),
    show: (stored: number): number => (mmol ? mgdlToMmol(stored) : stored),
    store: (shown: number): number => (mmol ? mmolToMgdl(shown) : shown),
  }
}

function Section({ spec, db, profile }: { spec: CardSpec; db: GymDb; profile: Profile }) {
  const { title, kind, fields } = spec
  const conv = useConv(spec, profile)
  const ranges = mergeRanges(profile.ranges)
  const [rows, setRows] = useState<HealthReading[]>([])
  const [date, setDate] = useState(() => toDateKey(new Date()))
  const [texts, setTexts] = useState<Record<string, string>>({})
  const [editId, setEditId] = useState<string | null>(null)
  const [editTexts, setEditTexts] = useState<Record<string, string>>({})
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    setRows(await listHealth(db, profile.id, kind))
  }, [db, profile.id, kind])

  useEffect(() => {
    let cancelled = false
    listHealth(db, profile.id, kind)
      .then((r) => {
        if (!cancelled) setRows(r)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, profile.id, kind])

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn()
      await reload()
    } catch {
      setError('Could not save. Check the values.')
    }
  }

  /** Parses typed texts; `keep` returns the stored value for fields left unchanged. */
  const parseAll = (t: Record<string, string>, keep?: (f: Field, text: string) => number | undefined) => {
    const out: Record<string, number> = {}
    for (const f of fields) {
      const text = (t[f.key] ?? '').trim()
      if (text === '') {
        if (!spec.optional) return null
        continue
      }
      const kept = keep?.(f, text)
      if (kept !== undefined) {
        out[f.key] = kept
        continue
      }
      const shown = parsePositive(text, 1_000_000)
      if (shown === null) return null
      out[f.key] = conv.store(shown)
    }
    return spec.optional && Object.keys(out).length === 0 ? null : out
  }

  const add = async () => {
    setError('')
    if (!date) return setError('Pick a date.')
    const values = parseAll(texts)
    if (!values) return setError('Enter valid values.')
    await run(async () => {
      await addHealth(db, profile.id, kind, date, values)
      setTexts({})
    })
  }

  const startEdit = (r: HealthReading) => {
    setError('')
    setConfirmId(null)
    setEditId(r.id)
    setEditTexts(
      Object.fromEntries(fields.filter((f) => r.values[f.key] !== undefined).map((f) => [f.key, String(conv.show(r.values[f.key]))])),
    )
  }

  const saveEdit = async (r: HealthReading) => {
    setError('')
    const values = parseAll(editTexts, (f, text) =>
      r.values[f.key] !== undefined && text === String(conv.show(r.values[f.key])) ? r.values[f.key] : undefined,
    )
    if (!values) return setError('Enter valid values.')
    await run(async () => {
      await updateHealth(db, r.id, values)
      setEditId(null)
    })
  }

  const latest = rows[0]
  const primary = fields[0]
  const chartPoints = rows
    .filter((r) => r.values[primary.key] !== undefined)
    .map((r) => ({ date: r.date, value: conv.show(r.values[primary.key]) }))
    .reverse()

  const valueText = (r: HealthReading, f: Field) =>
    r.values[f.key] === undefined ? '--' : `${conv.show(r.values[f.key])} ${conv.unit(f)}`

  return (
    <section className="card" aria-label={title}>
      <h2>{title}</h2>
      {latest ? (
        fields.length === 1 ? (
          <p data-testid="latest" data-status={rangeStatus(primary.metric, latest.values[primary.key], ranges)} className="latest">
            {valueText(latest, primary)}
          </p>
        ) : (
          <p className="latest">
            {fields.map((f) =>
              latest.values[f.key] === undefined ? null : (
                <span
                  key={f.key}
                  data-testid={`latest-${f.key}`}
                  data-status={rangeStatus(f.metric, latest.values[f.key], ranges)}
                  style={{ marginRight: 8 }}
                >
                  {f.label} {valueText(latest, f)}
                </span>
              ),
            )}
          </p>
        )
      ) : (
        <p className="muted">No readings yet</p>
      )}
      <LineChart points={chartPoints} label={`${title} chart`} showDates />
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div>
        <label>
          Date
          <input aria-label={`${title} date`} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        {fields.map((f) => (
          <input
            key={f.key}
            aria-label={`${title} ${f.label}`}
            placeholder={fields.length > 1 ? f.label : ''}
            inputMode="decimal"
            value={texts[f.key] ?? ''}
            onChange={(e) => setTexts({ ...texts, [f.key]: e.target.value })}
          />
        ))}
        {fields.length === 1 && <span className="unit">{conv.unit(primary)}</span>}{' '}
        <button type="button" aria-label={`Add ${title}`} onClick={add}>
          Add
        </button>
      </div>
      {rows.length === 0 ? null : (
        <ul className="sheet-list">
          {rows.map((r) => (
            <li key={r.id}>
              <span>{r.date}</span>{' '}
              {editId === r.id ? (
                <>
                  {fields.map((f) => (
                    <input
                      key={f.key}
                      aria-label={`Edit ${title} ${f.label}`}
                      inputMode="decimal"
                      value={editTexts[f.key] ?? ''}
                      onChange={(e) => setEditTexts({ ...editTexts, [f.key]: e.target.value })}
                    />
                  ))}
                  <button type="button" aria-label={`Save ${title} ${r.date}`} onClick={() => saveEdit(r)}>
                    Save
                  </button>
                  <button type="button" onClick={() => setEditId(null)}>
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  {fields.map((f) =>
                    r.values[f.key] === undefined ? null : (
                      <strong key={f.key} data-status={rangeStatus(f.metric, r.values[f.key], ranges)} style={{ marginRight: 6 }}>
                        {fields.length > 1 ? `${f.label} ` : ''}
                        {valueText(r, f)}
                      </strong>
                    ),
                  )}
                  <button type="button" aria-label={`Edit ${title} ${r.date}`} onClick={() => startEdit(r)}>
                    Edit
                  </button>
                  {confirmId === r.id ? (
                    <>
                      <span>Delete?</span>
                      <button
                        type="button"
                        onClick={() =>
                          run(async () => {
                            await deleteHealth(db, r.id)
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
                      aria-label={`Delete ${title} ${r.date}`}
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
    </section>
  )
}

function PeriodSection({ db, profile }: { db: GymDb; profile: Profile }) {
  const [rows, setRows] = useState<PeriodEntry[]>([])
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [editStart, setEditStart] = useState('')
  const [editEnd, setEditEnd] = useState('')
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    setRows(await listPeriods(db, profile.id))
  }, [db, profile.id])

  useEffect(() => {
    let cancelled = false
    listPeriods(db, profile.id)
      .then((r) => {
        if (!cancelled) setRows(r)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, profile.id])

  const add = async () => {
    setError('')
    if (!start) return setError('Pick a start date.')
    if (end && end < start) return setError('End date is before the start date.')
    try {
      await addPeriod(db, profile.id, start, end || undefined)
      setStart('')
      setEnd('')
      await reload()
    } catch {
      setError('Could not save. Check the dates.')
    }
  }

  const saveEdit = async (id: string) => {
    setError('')
    if (!editStart) return setError('Pick a start date.')
    if (editEnd && editEnd < editStart) return setError('End date is before the start date.')
    try {
      await updatePeriod(db, id, { startDate: editStart, endDate: editEnd || null })
      setEditId(null)
      await reload()
    } catch {
      setError('Could not save. Check the dates.')
    }
  }

  return (
    <section className="card" aria-label="Period">
      <h2>Period</h2>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div>
        <label>
          Start
          <input aria-label="Period start" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label>
          End (optional)
          <input aria-label="Period end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>{' '}
        <button type="button" onClick={add}>
          Add period
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="muted">No periods logged</p>
      ) : (
        <ul className="sheet-list">
          {rows.map((p) => (
            <li key={p.id}>
              {editId === p.id ? (
                <>
                  <label>
                    Edit start
                    <input aria-label="Edit period start" type="date" value={editStart} onChange={(e) => setEditStart(e.target.value)} />
                  </label>
                  <label>
                    Edit end
                    <input aria-label="Edit period end" type="date" value={editEnd} onChange={(e) => setEditEnd(e.target.value)} />
                  </label>{' '}
                  <button type="button" onClick={() => saveEdit(p.id)}>
                    Save
                  </button>
                  <button type="button" onClick={() => setEditId(null)}>
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <span>
                    {p.startDate}
                    {p.endDate ? ` to ${p.endDate}` : ' (ongoing)'}
                  </span>{' '}
                  <button
                    type="button"
                    aria-label={`Edit period ${p.startDate}`}
                    onClick={() => {
                      setError('')
                      setConfirmId(null)
                      setEditId(p.id)
                      setEditStart(p.startDate)
                      setEditEnd(p.endDate ?? '')
                    }}
                  >
                    Edit
                  </button>
                </>
              )}{' '}
              {editId === p.id ? null : confirmId === p.id ? (
                <>
                  <span>Delete?</span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deletePeriod(db, p.id)
                        setConfirmId(null)
                        await reload()
                      } catch {
                        setError('Could not delete.')
                      }
                    }}
                  >
                    Yes
                  </button>
                  <button type="button" onClick={() => setConfirmId(null)}>
                    No
                  </button>
                </>
              ) : (
                <button type="button" aria-label={`Delete period ${p.startDate}`} onClick={() => setConfirmId(p.id)}>
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function HealthScreen({ db, profile }: { db: GymDb; profile: Profile }) {
  return (
    <section className="gym health-screen">
      <PhotoHead src={photos.bannerPlates}>
        <h1>Health</h1>
      </PhotoHead>
      <p className="muted">Guide only, not medical advice.</p>
      {CARDS.map(({ heading, spec }) => (
        <div key={spec.kind}>
          {heading && <h2>{heading}</h2>}
          <Section spec={spec} db={db} profile={profile} />
        </div>
      ))}
      {profile.sex === 'female' && <PeriodSection db={db} profile={profile} />}
    </section>
  )
}
