import { useCallback, useEffect, useRef, useState } from 'react'
import { latestReading } from '../db/bodyRepo'
import type { GymDb } from '../db/db'
import { addPhotoNote, deletePhotoNote, listPhotoNotes, POSES, updatePhotoNote } from '../db/photoRepo'
import type { PhotoNote, Profile } from '../db/types'
import { toDateKey } from '../lib/dateKey'
import { displayToKg, kgToDisplay } from '../lib/units'
import { parsePositive } from '../lib/validate'

const poseLabel = (k: PhotoNote['pose']) => POSES.find((p) => p.key === k)!.label
const round1 = (n: number) => String(Math.round(n * 10) / 10)

export default function PhotoLogScreen({ db, profile, onBack }: { db: GymDb; profile: Profile; onBack: () => void }) {
  const unit = profile.weightUnit
  const [rows, setRows] = useState<PhotoNote[]>([])
  const [open, setOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [fileName, setFileName] = useState('')
  const [date, setDate] = useState('')
  const [pose, setPose] = useState<PhotoNote['pose']>('front')
  const [weight, setWeight] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const refresh = useCallback(() => listPhotoNotes(db, profile.id).then(setRows), [db, profile.id])
  useEffect(() => {
    void refresh()
  }, [refresh])

  const openNew = async () => {
    const latest = await latestReading(db, profile.id, 'weight')
    setEditId(null)
    setFileName('')
    setDate(toDateKey(new Date()))
    setPose('front')
    setWeight(latest ? round1(kgToDisplay(latest.value, unit)) : '')
    setNote('')
    setError('')
    setOpen(true)
  }

  const openEdit = (r: PhotoNote) => {
    setEditId(r.id)
    setFileName(r.fileName)
    setDate(r.date)
    setPose(r.pose)
    setWeight(r.weightKg !== undefined ? round1(kgToDisplay(r.weightKg, unit)) : '')
    setNote(r.note ?? '')
    setError('')
    setOpen(true)
  }

  // Only the name and modified date are read; the picture itself is never opened.
  const picked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) {
      setFileName(f.name)
      if (f.lastModified) setDate(toDateKey(new Date(f.lastModified)))
    }
    e.target.value = ''
  }

  const save = async () => {
    const w = weight.trim() ? parsePositive(weight, 1000) : undefined
    if (w === null) return setError('Enter a valid weight.')
    try {
      const f = { date, pose, fileName, note, ...(w !== undefined ? { weightKg: displayToKg(w, unit) } : {}) }
      if (editId) await updatePhotoNote(db, editId, f)
      else await addPhotoNote(db, profile.id, f)
      setOpen(false)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message + '.' : 'Could not save.')
    }
  }

  return (
    <section className="gym">
      <button type="button" onClick={onBack}>
        Back
      </button>
      <h1>Progress photo log</h1>
      <p className="muted">Take the photo with your phone camera, then pick it here to note its name. The photo stays in your gallery.</p>
      <button type="button" className="primary" onClick={() => void openNew()}>
        Add photo note
      </button>
      {open && (
        <div role="dialog" aria-label="Photo note" className="body-sheet">
          <div className="sheet-head">
            <h2>{editId ? 'Edit photo note' : 'Add photo note'}</h2>
            <button type="button" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <input ref={input} type="file" accept="image/*" hidden data-testid="photo-input" onChange={picked} />
          <button type="button" onClick={() => input.current?.click()}>
            Choose photo
          </button>
          <label>
            File name
            <input value={fileName} onChange={(e) => setFileName(e.target.value)} maxLength={200} />
          </label>
          <label>
            Date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label>
            Pose
            <select value={pose} onChange={(e) => setPose(e.target.value as PhotoNote['pose'])}>
              {POSES.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Weight ({unit})
            <input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
          </label>
          <label>
            Note
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
          </label>
          <button type="button" className="primary" onClick={() => void save()}>
            Save photo note
          </button>
        </div>
      )}
      {rows.length === 0 ? (
        <p className="muted">No photo notes yet</p>
      ) : (
        <ul className="sheet-list">
          {rows.map((r) => (
            <li key={r.id}>
              <span>
                {r.date} · {poseLabel(r.pose)}
                {r.weightKg !== undefined && ` · ${round1(kgToDisplay(r.weightKg, unit))} ${unit}`}
              </span>
              <span>{r.fileName}</span>
              {r.note && <span className="muted">{r.note}</span>}
              <button type="button" aria-label={`Edit ${r.fileName}`} onClick={() => openEdit(r)}>
                Edit
              </button>
              <button type="button" aria-label={`Delete ${r.fileName}`} onClick={() => void deletePhotoNote(db, r.id).then(refresh)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
