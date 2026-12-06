import { ROUTINE_TEMPLATES } from '../data/routineTemplates'
import { toDateKey } from '../lib/dateKey'
import { newId, type GymDb } from './db'
import { copyTemplate } from './routineRepo'
import type { Program, ProgramDay, Routine } from './types'

const byPos = (a: ProgramDay, b: ProgramDay) => a.week - b.week || a.dayNo - b.dayNo

export async function listPrograms(db: GymDb, profileId: string): Promise<Program[]> {
  return db.programs.where('profileId').equals(profileId).toArray()
}

export async function activeProgram(db: GymDb, profileId: string): Promise<Program | undefined> {
  return (await listPrograms(db, profileId)).find((p) => p.active)
}

/** Lays already-saved routines (one per training day) over the weeks and makes the program active. */
export async function createProgram(db: GymDb, profileId: string, name: string, weeks: number, routines: Routine[], templateId?: string): Promise<Program> {
  const days: ProgramDay[] = []
  for (let w = 1; w <= weeks; w++) routines.forEach((r, i) => days.push({ week: w, dayNo: i + 1, routineId: r.id }))
  const program: Program = { id: newId(), profileId, name, ...(templateId ? { templateId } : {}), weeks, days, startedOn: toDateKey(new Date()), currentPos: { week: 1, dayNo: 1 }, active: true }
  await db.transaction('rw', db.programs, async () => {
    for (const p of await listPrograms(db, profileId)) if (p.active) await db.programs.update(p.id, { active: false })
    await db.programs.add(program)
  })
  return program
}

/** Copies the template's routines and lays them over the weeks. One program is active at a time. */
export async function startProgram(db: GymDb, profileId: string, templateId: string, weeks = 8): Promise<Program> {
  const t = ROUTINE_TEMPLATES.find((x) => x.id === templateId)
  if (!t) throw new Error('Unknown template')
  const routines = await copyTemplate(db, profileId, templateId)
  return createProgram(db, profileId, t.name, weeks, routines, templateId)
}

export function currentDay(p: Program): ProgramDay | undefined {
  return p.days.find((d) => d.week === p.currentPos.week && d.dayNo === p.currentPos.dayNo)
}

export const currentRoutineId = (p: Program | undefined): string | undefined => (p && p.active ? currentDay(p)?.routineId : undefined)

/** Moves to the next day when the finished routine is today's day; ends the program after the last day. */
export async function advanceProgram(db: GymDb, profileId: string, routineId: string): Promise<void> {
  const p = await activeProgram(db, profileId)
  if (!p || currentRoutineId(p) !== routineId) return
  const sorted = [...p.days].sort(byPos)
  const idx = sorted.findIndex((d) => d.week === p.currentPos.week && d.dayNo === p.currentPos.dayNo)
  const next = sorted[idx + 1]
  await db.programs.update(p.id, next ? { currentPos: { week: next.week, dayNo: next.dayNo } } : { active: false })
}

export async function stopProgram(db: GymDb, id: string): Promise<void> {
  await db.programs.update(id, { active: false })
}
