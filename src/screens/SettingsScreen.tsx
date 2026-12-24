import { sentence } from '../lib/text'
import { useEffect, useState } from 'react'
import ConfirmDialog from '../components/ConfirmDialog'
import { BackupError, backupMessage, describeLastBackup, importAll, parseBackup, resetAll, shareBackup, downloadBackup, downloadText, type BackupResult } from '../db/backup'
import { setsCsv } from '../lib/analytics'
import type { GymDb } from '../db/db'
import { updateProfile } from '../db/profileRepo'
import { loadSampleData, removeSampleData } from '../db/sampleData'
import type { HealthyRange, Profile } from '../db/types'
import { toDateKey } from '../lib/dateKey'
import { DEFAULT_RANGES, mergeRanges } from '../lib/ranges'
import { cmToDisplay, displayToCm, type LengthUnit, type WeightUnit } from '../lib/units'
import { parsePositive } from '../lib/validate'
import { AUTO_VOICE, loadVoices, speak } from '../voice/speech'

const GOALS = [
  { key: 'kcal', label: 'Daily calories goal', max: 20000 },
  { key: 'waterGlasses', label: 'Daily water glasses goal', max: 50 },
  { key: 'sleepHours', label: 'Daily sleep hours goal', max: 24 },
  { key: 'steps', label: 'Daily steps goal', max: 200000 },
] as const

const METRICS = Object.keys(DEFAULT_RANGES)
const MAX_RANGE = 100000
const str = (n?: number): string => (n === undefined ? '' : String(n))

const MAX_BACKUP_BYTES = 50 * 1024 * 1024
const readText = (file: File): Promise<string> =>
  typeof file.text === 'function'
    ? file.text()
    : new Promise((resolve, reject) => {
        const r = new FileReader()
        r.onload = () => resolve(String(r.result))
        r.onerror = () => reject(r.error)
        r.readAsText(file)
      })

export default function SettingsScreen({
  db,
  profile,
  onBack,
  onRestored,
  onSaved,
  onOpenAbout,
  onOpenGuide,
  onReset,
}: {
  db: GymDb
  profile: Profile
  onBack: () => void
  onRestored: () => void
  onSaved?: (p: Profile) => void
  onOpenAbout?: () => void
  onOpenGuide?: () => void
  /** Called after all data was deleted. */
  onReset?: () => void
}) {
  const [resetOpen, setResetOpen] = useState(false)
  const [resetText, setResetText] = useState('')
  const [sex, setSex] = useState(profile.sex)
  const [lengthUnit, setLengthUnit] = useState<LengthUnit>(profile.lengthUnit)
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(profile.weightUnit)
  const [sugarUnit, setSugarUnit] = useState(profile.sugarUnit)
  const [voiceLang, setVoiceLang] = useState(profile.voiceLang)
  const [voiceName, setVoiceName] = useState(profile.voiceName ?? AUTO_VOICE)
  const [walkAlerts, setWalkAlerts] = useState(profile.walkAlerts !== false)
  const [walkKmAlerts, setWalkKmAlerts] = useState(profile.walkKmAlerts !== false)
  const [walkKeepRunning, setWalkKeepRunning] = useState(profile.walkKeepRunning === true)
  const [voices, setVoices] = useState<{ name: string; lang: string }[]>([])
  useEffect(() => {
    let on = true
    loadVoices().then((v) => on && setVoices(v.filter((x) => /^en/i.test(x.lang)))).catch(() => {})
    return () => {
      on = false
    }
  }, [])
  const [heightText, setHeightText] = useState<string | null>(null)
  const [tolerance, setTolerance] = useState(String(profile.toleranceCm))
  const [goals, setGoals] = useState<Record<string, string>>(() =>
    Object.fromEntries(GOALS.map((g) => [g.key, str(profile.goals[g.key])])),
  )
  const [ranges, setRanges] = useState<Record<string, { min: string; max: string }>>(() => {
    const merged = mergeRanges(profile.ranges)
    return Object.fromEntries(METRICS.map((m) => [m, { min: str(merged[m].min), max: str(merged[m].max) }]))
  })
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<unknown>(null)
  const [hasPending, setHasPending] = useState(false)
  const [sampleAsk, setSampleAsk] = useState<'load' | 'remove' | null>(null)
  const [sampleMessage, setSampleMessage] = useState('')

  const heightShown = heightText ?? (profile.heightCm === undefined ? '' : String(cmToDisplay(profile.heightCm, lengthUnit)))

  const save = async () => {
    setError('')
    setMessage('')
    let heightCm = profile.heightCm
    if (heightText !== null) {
      if (heightText.trim() === '') heightCm = undefined
      else {
        const v = parsePositive(heightText, 1000)
        if (v === null) return setError('Enter a valid height.')
        heightCm = displayToCm(v, lengthUnit)
      }
    }
    const tol = parsePositive(tolerance, 1000)
    if (tol === null) return setError('Goal tolerance must be a positive number.')
    const nextGoals: Profile['goals'] = {}
    for (const g of GOALS) {
      const t = goals[g.key].trim()
      if (t === '') continue
      const v = parsePositive(t, g.max)
      if (v === null) return setError(`${g.label} must be a positive number up to ${g.max}.`)
      nextGoals[g.key] = v
    }
    const nextRanges: Record<string, HealthyRange> = {}
    for (const m of METRICS) {
      const def = DEFAULT_RANGES[m]
      const parse = (t: string): number | undefined | null => (t.trim() === '' ? undefined : parsePositive(t, MAX_RANGE))
      const min = parse(ranges[m].min)
      const max = parse(ranges[m].max)
      if (min === null || max === null) return setError(`Enter valid numbers for the ${m} range.`)
      if (min !== undefined && max !== undefined && min > max) return setError(`The ${m} minimum is above its maximum.`)
      if (min === def.min && max === def.max) continue
      const r: HealthyRange = {}
      if (min !== undefined) r.min = min
      if (max !== undefined) r.max = max
      if (def.maxExclusive) r.maxExclusive = true
      nextRanges[m] = r
    }
    try {
      const p = await updateProfile(db, {
        sex,
        heightCm,
        lengthUnit,
        weightUnit,
        sugarUnit,
        voiceLang: voiceLang.trim() || 'en-IN',
        voiceName: voiceName === AUTO_VOICE ? undefined : voiceName,
        walkAlerts,
        walkKmAlerts,
        walkKeepRunning,
        toleranceCm: tol,
        goals: nextGoals,
        ranges: nextRanges,
      })
      onSaved?.(p)
      setMessage('Saved.')
    } catch {
      setError('Could not save settings.')
    }
  }

  const exportBackup = async (make: (d: GymDb) => Promise<BackupResult>) => {
    setError('')
    setMessage('')
    try {
      const r = await make(db)
      if (r.method === 'cancelled') {
        setMessage(backupMessage(r))
        return
      }
      const p = await updateProfile(db, { lastBackupAt: new Date().toISOString() })
      onSaved?.(p)
      setMessage(backupMessage(r))
    } catch {
      setError('Could not export the backup.')
    }
  }

  const exportCsv = async () => {
    setError('')
    setMessage('')
    const mine = await db.sets.where('profileId').equals(profile.id).toArray()
    if (!mine.length) return setMessage('No sets logged yet, so there is nothing to put in a spreadsheet.')
    const name = `gym-sets-${toDateKey(new Date())}.csv`
    downloadText(name, setsCsv(mine, await db.exercises.toArray()), 'text/csv')
    setMessage(`Spreadsheet saved to the Downloads folder as ${name}.`)
  }

  const chooseFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    setError('')
    setMessage('')
    if (!file) return
    if (file.size > MAX_BACKUP_BYTES) {
      setError('That file is too large to be a backup.')
      return
    }
    try {
      setPending(parseBackup(await readText(file)))
      setHasPending(true)
    } catch (err) {
      setError(err instanceof BackupError ? err.message : 'Could not read that file.')
    }
  }

  const confirmRestore = async () => {
    const data = pending
    setHasPending(false)
    setPending(null)
    try {
      await importAll(db, data)
      onRestored()
    } catch (err) {
      setError(err instanceof BackupError ? err.message : 'Restore failed. Your existing data was not changed.')
    }
  }

  const runSample = async () => {
    const ask = sampleAsk
    setSampleAsk(null)
    setError('')
    try {
      if (ask === 'load') {
        const n = await loadSampleData(db, profile.id, toDateKey(new Date()))
        setSampleMessage(`Added ${n} sample entries`)
      } else if (ask === 'remove') {
        const n = await removeSampleData(db, profile.id)
        setSampleMessage(`Removed ${n} sample entries`)
      }
    } catch {
      setSampleMessage('')
      setError('Could not change the sample data.')
    }
  }

  return (
    <section className="gym">
      <button type="button" onClick={onBack}>
        Back
      </button>
      <h1>Settings</h1>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div>
        <label>
          Sex
          <select value={sex} onChange={(e) => setSex(e.target.value as Profile['sex'])}>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </label>
      </div>
      <div>
        <label>
          Height
          <input inputMode="decimal" value={heightShown} onChange={(e) => setHeightText(e.target.value)} />
        </label>{' '}
        <span className="unit">{lengthUnit}</span>
      </div>
      <div>
        <label>
          Length unit
          <select value={lengthUnit} onChange={(e) => setLengthUnit(e.target.value as LengthUnit)}>
            <option value="cm">cm</option>
            <option value="in">in</option>
          </select>
        </label>
      </div>
      <div>
        <label>
          Weight unit
          <select value={weightUnit} onChange={(e) => setWeightUnit(e.target.value as WeightUnit)}>
            <option value="kg">kg</option>
            <option value="lb">lb</option>
          </select>
        </label>
      </div>
      <div>
        <label>
          Sugar unit
          <select value={sugarUnit} onChange={(e) => setSugarUnit(e.target.value as Profile['sugarUnit'])}>
            <option value="mgdl">mg/dL</option>
            <option value="mmol">mmol/L</option>
          </select>
        </label>
      </div>
      <div>
        <label>
          Voice language
          <input value={voiceLang} onChange={(e) => setVoiceLang(e.target.value)} />
        </label>
      </div>
      <div>
        <label className="wide">
          Counting voice
          <select value={voiceName} onChange={(e) => setVoiceName(e.target.value)}>
            <option value={AUTO_VOICE}>Auto (male)</option>
            {voiceName !== AUTO_VOICE && !voices.some((x) => x.name === voiceName) && (
              <option value={voiceName}>{voiceName}</option>
            )}
            {voices.map((x) => (
              <option key={x.name} value={x.name}>
                {x.name} ({x.lang})
              </option>
            ))}
          </select>
        </label>{' '}
        <button type="button" onClick={() => speak('One, two, three', voiceLang, voiceName)}>
          Test voice
        </button>
      </div>
      <div>
        <label>
          <input type="checkbox" checked={walkAlerts} onChange={(e) => setWalkAlerts(e.target.checked)} /> Walk alerts
        </label>
        <p className="muted">Speak and beep when a walk pauses because the screen locked, and when it resumes.</p>
      </div>
      <div>
        <label>
          <input type="checkbox" checked={walkKmAlerts} onChange={(e) => setWalkKmAlerts(e.target.checked)} /> Kilometre alerts
        </label>
        <p className="muted">Speak the distance and time at every kilometre of a walk or run (while the app is open).</p>
      </div>
      <div>
        <label>
          <input type="checkbox" checked={walkKeepRunning} onChange={(e) => setWalkKeepRunning(e.target.checked)} /> Keep walk running when screen is off (experimental)
        </label>
        <p className="muted">May use more battery and does not work on every phone.</p>
      </div>
      <div>
        <label>
          Goal tolerance (cm)
          <input inputMode="decimal" value={tolerance} onChange={(e) => setTolerance(e.target.value)} />
        </label>
      </div>
      <h2>Daily goals</h2>
      {GOALS.map((g) => (
        <div key={g.key}>
          <label>
            {g.label}
            <input
              inputMode="decimal"
              value={goals[g.key]}
              onChange={(e) => setGoals({ ...goals, [g.key]: e.target.value })}
            />
          </label>
        </div>
      ))}
      <h2>Healthy ranges</h2>
      <p className="muted">Guide only. Sugar and cholesterol ranges are in mg/dL.</p>
      {METRICS.map((m) => (
        <div key={m} className="range-row">
          <strong>{sentence(m)}</strong>{' '}
          <input
            aria-label={`${m} min`}
            inputMode="decimal"
            placeholder="Min"
            value={ranges[m].min}
            onChange={(e) => setRanges({ ...ranges, [m]: { ...ranges[m], min: e.target.value } })}
          />{' '}
          <input
            aria-label={`${m} max`}
            inputMode="decimal"
            placeholder="Max"
            value={ranges[m].max}
            onChange={(e) => setRanges({ ...ranges, [m]: { ...ranges[m], max: e.target.value } })}
          />{' '}
          <button
            type="button"
            aria-label={`Reset ${m} to default`}
            onClick={() =>
              setRanges({ ...ranges, [m]: { min: str(DEFAULT_RANGES[m].min), max: str(DEFAULT_RANGES[m].max) } })
            }
          >
            Reset
          </button>
        </div>
      ))}
      <p>
        <button type="button" className="primary" onClick={save}>
          Save settings
        </button>
      </p>
      <h2>Backup</h2>
      <p>
        <strong>Last backup:</strong> <span data-testid="last-backup">{describeLastBackup(profile.lastBackupAt)}</span>
      </p>
      <p className="muted">The backup is one file with all your data (workouts, food, body, routines). Back up now saves it to your phone's Downloads folder. Send a copy lets you put it in Drive or email it (as a .txt file, which Restore also accepts).</p>
      <button type="button" className="primary" onClick={() => void exportBackup(downloadBackup)}>
        Back up now
      </button>{' '}
      <button type="button" onClick={() => void exportBackup(shareBackup)}>
        Send a copy
      </button>{' '}
      <button type="button" onClick={() => void exportCsv()}>
        Spreadsheet (CSV)
      </button>
      {message && <p role="status" className="empty empty-ok">{message}</p>}
      <div>
        <label>
          Restore backup
          <input type="file" accept="application/json,.json,text/plain,.txt" onChange={chooseFile} />
        </label>
      </div>
      <h2>Sample data</h2>
      <p className="muted">Practice entries to see how the charts look. Your own entries are never changed.</p>
      <button type="button" onClick={() => setSampleAsk('load')}>
        Load sample data
      </button>{' '}
      <button type="button" onClick={() => setSampleAsk('remove')}>
        Remove sample data
      </button>
      {sampleMessage && <p role="status">{sampleMessage}</p>}
      {onOpenAbout && (
        <p>
          <button type="button" onClick={onOpenAbout}>
            About and privacy
          </button>
        </p>
      )}
      {onOpenGuide && (
        <p>
          <button type="button" onClick={onOpenGuide}>
            User guide
          </button>
        </p>
      )}
      {onReset && (
        <section className="card" aria-label="Reset all data">
          <h2>Reset all data</h2>
          <p className="muted">Deletes everything on this phone (workouts, routines, body sizes, health, food, photos notes and settings) and starts again as new. This cannot be undone. Back up first if you may want your data later.</p>
          {resetOpen ? (
            <div>
              <label className="wide">
                Type DELETE to confirm
                <input value={resetText} onChange={(e) => setResetText(e.target.value)} autoCapitalize="characters" />
              </label>
              <button
                type="button"
                className="primary"
                disabled={resetText.trim() !== 'DELETE'}
                onClick={async () => {
                  await resetAll(db)
                  setResetOpen(false)
                  setResetText('')
                  onReset()
                }}
              >
                Delete everything
              </button>{' '}
              <button type="button" onClick={() => { setResetOpen(false); setResetText('') }}>
                Cancel
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setResetOpen(true)}>
              Reset all data
            </button>
          )}
        </section>
      )}
      {sampleAsk && (
        <ConfirmDialog
          message={
            sampleAsk === 'load'
              ? 'Add about 3 months of practice entries? You can remove them any time from Settings.'
              : 'Delete only the sample entries? Your own entries are not deleted.'
          }
          onConfirm={runSample}
          onCancel={() => setSampleAsk(null)}
        />
      )}
      {hasPending && (
        <ConfirmDialog
          message="Replace all data on this phone with this backup? This cannot be undone."
          onConfirm={confirmRestore}
          onCancel={() => {
            setHasPending(false)
            setPending(null)
          }}
        />
      )}
    </section>
  )
}
