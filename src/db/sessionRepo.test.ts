import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { openDb } from './db'
import { finishSession, listSessions, startSession } from './sessionRepo'

let n = 0
const fresh = () => openDb(`t-session-${Date.now()}-${n++}`)

test('starting the same routine twice in a day reuses the open session', async () => {
  const db = fresh()
  const a = await startSession(db, 'p', '2026-12-09', 'r1')
  const b = await startSession(db, 'p', '2026-12-09', 'r1')
  expect(b.id).toBe(a.id)
  expect(await db.sessions.count()).toBe(1)
})

test('a finished session is not reused, and other routines get their own', async () => {
  const db = fresh()
  const a = await startSession(db, 'p', '2026-12-09', 'r1')
  await finishSession(db, a.id)
  expect((await db.sessions.get(a.id))!.endedAt).toBeTruthy()
  const b = await startSession(db, 'p', '2026-12-09', 'r1')
  const c = await startSession(db, 'p', '2026-12-09', 'r2')
  expect(new Set([a.id, b.id, c.id]).size).toBe(3)
  expect((await listSessions(db, 'p')).length).toBe(3)
})
