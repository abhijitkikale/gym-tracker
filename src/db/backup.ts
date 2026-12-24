import type { GymDb } from './db'
import { PROFILE_TABLES } from './types'

export interface BackupFile {
  version: 1
  exportedAt: string
  tables: Record<string, unknown[]>
}

export class BackupError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BackupError'
  }
}

const ALL_TABLES = ['profiles', ...PROFILE_TABLES]
const MAX_ROWS = 500_000

export async function exportAll(db: GymDb): Promise<BackupFile> {
  const tables: Record<string, unknown[]> = {}
  await db.transaction('r', ALL_TABLES, async () => {
    for (const name of ALL_TABLES) tables[name] = await db.table(name).toArray()
  })
  return { version: 1, exportedAt: new Date().toISOString(), tables }
}

export function parseBackup(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new BackupError('This file is not valid JSON, so it cannot be a backup.')
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function validate(file: unknown): BackupFile {
  if (!isObject(file)) throw new BackupError('This is not a backup file.')
  if (file.version !== 1) throw new BackupError('Unsupported backup version.')
  if (!isObject(file.tables)) throw new BackupError('The backup has no data tables.')
  const tables = file.tables
  let total = 0
  // Backups made before the photo log existed have no photoNotes table: treat it as empty.
  if (tables.photoNotes === undefined) tables.photoNotes = []
  // Likewise for the training tables added later.
  for (const t of ['sessions', 'routines', 'programs']) if (tables[t] === undefined) tables[t] = []
  for (const name of ALL_TABLES) {
    const rows = tables[name]
    if (!Array.isArray(rows)) throw new BackupError(`The backup is missing the "${name}" table.`)
    total += rows.length
    if (total > MAX_ROWS) throw new BackupError('The backup is too large.')
    const needsProfile = PROFILE_TABLES.includes(name)
    rows.forEach((row, i) => {
      if (!isObject(row) || typeof row.id !== 'string') {
        throw new BackupError(`Row ${i + 1} in "${name}" is malformed.`)
      }
      if (needsProfile && typeof row.profileId !== 'string') {
        throw new BackupError(`Row ${i + 1} in "${name}" has no profile.`)
      }
    })
  }
  const profiles = tables.profiles as Record<string, unknown>[]
  if (profiles.length === 0) throw new BackupError('The backup has no profile.')
  for (const p of profiles) {
    if (p.sex !== 'male' && p.sex !== 'female') throw new BackupError('The backup profile is malformed.')
    if (p.lengthUnit !== 'cm' && p.lengthUnit !== 'in') throw new BackupError('The backup profile is malformed.')
    if (p.weightUnit !== 'kg' && p.weightUnit !== 'lb') throw new BackupError('The backup profile is malformed.')
    if (!isObject(p.goals)) throw new BackupError('The backup profile is malformed.')
  }
  const ids = new Set(profiles.map((p) => p.id))
  for (const name of PROFILE_TABLES) {
    for (const row of tables[name] as Record<string, unknown>[]) {
      if (row.profileId !== 'shared' && !ids.has(row.profileId)) {
        throw new BackupError(`A row in "${name}" belongs to a profile that is not in the backup.`)
      }
    }
  }
  return file as unknown as BackupFile
}

/** Validates, then replaces every table in one transaction. Any failure leaves existing data untouched. */
export async function importAll(db: GymDb, file: unknown): Promise<void> {
  const backup = validate(file)
  try {
    await db.transaction('rw', ALL_TABLES, async () => {
      for (const name of ALL_TABLES) await db.table(name).clear()
      for (const name of ALL_TABLES) await db.table(name).bulkAdd(backup.tables[name] as object[])
    })
  } catch {
    throw new BackupError('Restore failed. Your existing data was not changed.')
  }
}

/** Deletes every row and the app's saved preferences, then the app starts as new. */
export async function resetAll(db: GymDb): Promise<void> {
  await db.transaction('rw', ALL_TABLES, async () => {
    for (const name of ALL_TABLES) await db.table(name).clear()
  })
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('gym.')) localStorage.removeItem(k)
  } catch {
    /* storage unavailable */
  }
}

/** `firstSeen` (ms) stops a brand-new user being nagged before there is anything to lose: no reminder in the first 3 days. */
export function shouldRemindBackup(lastBackupAt: string | undefined, now: Date, days = 14, firstSeen?: number): boolean {
  if (!lastBackupAt) return firstSeen === undefined || now.getTime() - firstSeen >= 3 * 86_400_000
  const t = Date.parse(lastBackupAt)
  if (Number.isNaN(t)) return true
  return now.getTime() - t >= days * 86_400_000
}

export interface BackupResult {
  method: 'share' | 'download' | 'cancelled'
  fileName: string
}

/** What to tell the person about where the backup file went. */
export function backupMessage(r: BackupResult): string {
  if (r.method === 'cancelled') return 'Backup cancelled. Nothing was saved.'
  if (r.method === 'share') return `Backup ${r.fileName} made. It is kept wherever you chose in the share window (Drive, Files, email ...).`
  return `Backup saved to this phone's Downloads folder as ${r.fileName}. Copy it somewhere safe too.`
}

/** "17 Dec 2026, 10:02 (today)" or "never". */
export function describeLastBackup(iso: string | undefined, now = new Date()): string {
  const t = iso ? new Date(iso) : undefined
  if (!t || Number.isNaN(t.getTime())) return 'never'
  const days = Math.floor((now.getTime() - t.getTime()) / 86_400_000)
  const when = t.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  return `${when} (${days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`})`
}

const todayKey = (): string => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Saves text as a file in the phone's Downloads folder. */
export function downloadText(fileName: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Safari can cancel a download whose URL is revoked straight away.
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

/** The reliable way: the backup file goes straight to the Downloads folder. */
export async function downloadBackup(db: GymDb): Promise<BackupResult> {
  const text = JSON.stringify(await exportAll(db))
  const fileName = `gym-backup-${todayKey()}.json`
  downloadText(fileName, text, 'application/json')
  return { method: 'download', fileName }
}

/**
 * Hands the backup to the phone's share sheet (Drive, email ...). Android Chrome refuses to share .json files, so the
 * same content goes as a .txt file, which Restore accepts too. If sharing is not possible it downloads instead.
 */
export async function shareBackup(db: GymDb): Promise<BackupResult> {
  const text = JSON.stringify(await exportAll(db))
  const fileName = `gym-backup-${todayKey()}.txt`
  const shareFile = new File([text], fileName, { type: 'text/plain' })
  if (navigator.share && navigator.canShare?.({ files: [shareFile] })) {
    try {
      await navigator.share({ files: [shareFile], title: 'Gym backup' })
      return { method: 'share', fileName }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return { method: 'cancelled', fileName }
    }
  }
  return downloadBackup(db)
}
