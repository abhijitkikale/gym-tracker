import { newId, type GymDb } from './db'
import type { Session } from './types'

export async function listSessions(db: GymDb, profileId: string): Promise<Session[]> {
  const rows = await db.sessions.where('profileId').equals(profileId).toArray()
  return rows.sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1))
}

/** Starts a session, or reuses the day's open session for the same routine. */
export async function startSession(db: GymDb, profileId: string, date: string, routineId?: string, name?: string): Promise<Session> {
  return db.transaction('rw', db.sessions, async () => {
    const open = await db.sessions
      .where('[profileId+date]')
      .equals([profileId, date])
      .filter((s) => !s.endedAt && s.routineId === routineId)
      .first()
    if (open) return open
    const session: Session = { id: newId(), profileId, date, startedAt: new Date().toISOString(), ...(routineId ? { routineId } : {}), ...(name ? { name } : {}) }
    await db.sessions.add(session)
    return session
  })
}

export async function finishSession(db: GymDb, id: string): Promise<void> {
  await db.sessions.update(id, { endedAt: new Date().toISOString() })
}
