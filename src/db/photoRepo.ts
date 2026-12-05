import { newId, type GymDb } from './db'
import type { PhotoNote } from './types'

export const POSES: { key: PhotoNote['pose']; label: string }[] = [
  { key: 'front', label: 'Front' },
  { key: 'side', label: 'Side' },
  { key: 'back', label: 'Back' },
  { key: 'other', label: 'Other' },
]

export type PhotoFields = Omit<PhotoNote, 'id' | 'profileId'>

function clean(f: PhotoFields): PhotoFields {
  const fileName = f.fileName.trim()
  if (!fileName || fileName.length > 200) throw new Error('Enter the photo file name')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) throw new Error('Enter a valid date')
  if (f.weightKg !== undefined && !(Number.isFinite(f.weightKg) && f.weightKg > 0 && f.weightKg <= 300)) {
    throw new Error('Enter a valid weight')
  }
  const out: PhotoFields = { date: f.date, pose: f.pose, fileName }
  if (f.weightKg !== undefined) out.weightKg = f.weightKg
  const note = f.note?.trim()
  if (note) out.note = note.slice(0, 500)
  return out
}

export async function addPhotoNote(db: GymDb, profileId: string, f: PhotoFields): Promise<PhotoNote> {
  const row: PhotoNote = { id: newId(), profileId, ...clean(f) }
  await db.photoNotes.add(row)
  return row
}

export async function updatePhotoNote(db: GymDb, id: string, f: PhotoFields): Promise<void> {
  const cur = await db.photoNotes.get(id)
  if (!cur) throw new Error('Photo note not found')
  await db.photoNotes.put({ id, profileId: cur.profileId, ...clean(f) })
}

export async function deletePhotoNote(db: GymDb, id: string): Promise<void> {
  await db.photoNotes.delete(id)
}

/** Newest date first. */
export async function listPhotoNotes(db: GymDb, profileId: string): Promise<PhotoNote[]> {
  const rows = await db.photoNotes.where('profileId').equals(profileId).toArray()
  return rows.sort((a, b) => (a.date === b.date ? (a.id < b.id ? 1 : -1) : a.date < b.date ? 1 : -1))
}
