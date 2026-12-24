import { ROUTINE_TEMPLATES } from '../data/routineTemplates'
import { toDateKey } from '../lib/dateKey'
import { addDays, daysBetween, parseKey, plannedDate, trainingDates } from '../lib/schedule'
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
export interface ProgramOptions {
  templateId?: string
  /** First training day (YYYY-MM-DD). Today when not given. */
  startDate?: string
  trainer?: string
  /** Weekdays to train on (0 = Sunday). Spread out automatically when not given. */
  weekdays?: number[]
}

export async function createProgram(db: GymDb, profileId: string, name: string, weeks: number, routines: Routine[], opts: ProgramOptions | string = {}): Promise<Program> {
  const { templateId, startDate, trainer, weekdays } = typeof opts === 'string' ? ({ templateId: opts } as ProgramOptions) : opts
  const start = startDate ?? toDateKey(new Date())
  const days: ProgramDay[] = []
  for (let w = 1; w <= weeks; w++) routines.forEach((r, i) => days.push({ week: w, dayNo: i + 1, routineId: r.id, date: plannedDate(start, w, i + 1, routines.length) }))
  const tr = trainer?.trim()
  const wd = weekdays?.length ? [...weekdays].sort((a, b) => a - b) : undefined
  if (wd) trainingDates(start, wd, days.length).forEach((date, i) => (days[i].date = date))
  const program: Program = { id: newId(), profileId, name, ...(templateId ? { templateId } : {}), ...(tr ? { trainer: tr } : {}), ...(wd ? { weekdays: wd } : {}), weeks, days, startedOn: start, currentPos: { week: 1, dayNo: 1 }, active: true }
  await db.transaction('rw', db.programs, async () => {
    for (const p of await listPrograms(db, profileId)) if (p.active) await db.programs.update(p.id, { active: false })
    await db.programs.add(program)
  })
  return program
}

/** Copies the template's routines and lays them over the weeks. One program is active at a time. */
export async function startProgram(db: GymDb, profileId: string, templateId: string, weeks = 8, opts: Omit<ProgramOptions, 'templateId'> = {}): Promise<Program> {
  const t = ROUTINE_TEMPLATES.find((x) => x.id === templateId)
  if (!t) throw new Error('Unknown template')
  const routines = await copyTemplate(db, profileId, templateId)
  return createProgram(db, profileId, t.name, weeks, routines, { ...opts, templateId })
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

/**
 * A planned day whose date has passed counts as done when something was logged on that date, even if "Finish workout"
 * was never pressed (for example the app was left mid-workout). Moves the plan forward past such days.
 */
export async function reconcileProgram(db: GymDb, profileId: string, today: string): Promise<void> {
  for (let guard = 0; guard < 60; guard++) {
    const p = await activeProgram(db, profileId)
    const d = p && currentDay(p)
    if (!p || !d) return
    const date = dayDate(p, d)
    if (date >= today) return
    const [sets, cardio] = await Promise.all([
      db.sets.where('[profileId+date]').equals([profileId, date]).count(),
      db.cardio.where('[profileId+date]').equals([profileId, date]).count(),
    ])
    if (sets + cardio === 0) return
    await advanceProgram(db, profileId, d.routineId)
  }
}

export async function stopProgram(db: GymDb, id: string): Promise<void> {
  await db.programs.update(id, { active: false })
}

const perWeekOf = (p: Program): number => p.days.filter((d) => d.week === 1).length || 1

/** Planned date of a day. Older programs have no stored dates, so they are worked out from the start date. */
export function dayDate(p: Program, d: ProgramDay): string {
  return d.date ?? plannedDate(p.startedOn ?? toDateKey(new Date()), d.week, d.dayNo, perWeekOf(p))
}

/** The planned day on a calendar date, if there is one. */
export function dayOn(p: Program | undefined, date: string): ProgramDay | undefined {
  return p?.days.find((d) => dayDate(p, d) === date)
}

/** True when this day was already done or passed (before the current position). */
export function isBeforeCurrent(p: Program, d: ProgramDay): boolean {
  return d.week < p.currentPos.week || (d.week === p.currentPos.week && d.dayNo < p.currentPos.dayNo)
}

/** The current day when its planned date is before today (a missed workout), otherwise undefined. */
export function missedDay(p: Program | undefined, today: string): ProgramDay | undefined {
  if (!p || !p.active) return undefined
  const d = currentDay(p)
  return d && dayDate(p, d) < today ? d : undefined
}

const save = async (db: GymDb, p: Program, days: ProgramDay[]) => db.programs.update(p.id, { days })

/** Moves every day that is not done yet (the current one and later) by `n` days. */
export async function shiftProgram(db: GymDb, id: string, n: number): Promise<void> {
  const p = await db.programs.get(id)
  if (!p || !Number.isInteger(n) || n === 0) return
  const cur = currentDay(p)
  if (p.weekdays?.length && cur) {
    // Keep to the chosen weekdays: the next workout moves by n days, on to the next training day.
    const first = trainingDates(addDays(dayDate(p, cur), n), p.weekdays, 1)[0]
    return relay(db, p, first)
  }
  await save(db, p, p.days.map((d) => (isBeforeCurrent(p, d) ? { ...d, date: dayDate(p, d) } : { ...d, date: addDays(dayDate(p, d), n) })))
}

/** Restarts the plan on a chosen date: the current day lands on `date`, later days keep their spacing. */
export async function restartProgramOn(db: GymDb, id: string, date: string): Promise<void> {
  const p = await db.programs.get(id)
  const cur = p && currentDay(p)
  if (!p || !cur) return
  if (p.weekdays?.length) return relay(db, p, date)
  await shiftProgram(db, id, daysBetween(dayDate(p, cur), date))
}

/** Puts the next workout on `first` and every later one on the following training weekdays. */
async function relay(db: GymDb, p: Program, first: string): Promise<void> {
  const todo = p.days.filter((d) => !isBeforeCurrent(p, d)).sort(byPos)
  const dates = [first, ...trainingDates(addDays(first, 1), p.weekdays!, todo.length - 1)]
  await save(db, p, p.days.map((d) => (isBeforeCurrent(p, d) ? { ...d, date: dayDate(p, d) } : { ...d, date: dates[todo.indexOf(d)] })))
}

/** Weekdays a program trains on; worked out from its current week when it was made without choosing them. */
export function programWeekdays(p: Program): number[] {
  if (p.weekdays?.length) return p.weekdays
  const week = p.days.filter((d) => d.week === p.currentPos.week)
  return [...new Set(week.map((d) => parseKey(dayDate(p, d)).getDay()))].sort((a, b) => a - b)
}

export interface ProgramEdit {
  name: string
  weeks: number
  weekdays: number[]
  /** One routine per training day of a week, in order. */
  routineIds: string[]
}

/** Rewrites every workout not done yet with the new week pattern and weekdays. Done days stay as they were. */
export async function editProgram(db: GymDb, id: string, edit: ProgramEdit, today = toDateKey(new Date())): Promise<void> {
  const p = await db.programs.get(id)
  if (!p) return
  const name = edit.name.trim()
  if (!name) throw new Error('Give your plan a name.')
  if (!edit.routineIds.length) throw new Error('Add at least one day.')
  if (!edit.weekdays.length) throw new Error('Choose at least one weekday.')
  const done = p.days.filter((d) => isBeforeCurrent(p, d)).map((d) => ({ ...d, date: dayDate(p, d) }))
  let week = p.currentPos.week
  let from = done.filter((d) => d.week === week).length
  if (from >= edit.routineIds.length) {
    week += 1
    from = 0
  }
  const todo: ProgramDay[] = []
  for (let w = week; w <= Math.max(edit.weeks, week); w++)
    edit.routineIds.forEach((routineId, i) => {
      if (w > week || i >= from) todo.push({ week: w, dayNo: i + 1, routineId })
    })
  const cur = currentDay(p)
  const planned = cur ? dayDate(p, cur) : today
  const weekdays = [...edit.weekdays].sort((a, b) => a - b)
  trainingDates(planned > today ? planned : today, weekdays, todo.length).forEach((date, i) => (todo[i].date = date))
  await db.programs.update(id, { name, weekdays, weeks: Math.max(edit.weeks, week), days: [...done, ...todo], currentPos: { week: todo[0].week, dayNo: todo[0].dayNo } })
}

/** Missed day: trains another day of the plan on `today`; the missed routine takes that day's place and date. */
export async function swapWithDay(db: GymDb, id: string, other: { week: number; dayNo: number }, today: string): Promise<void> {
  const p = await db.programs.get(id)
  const cur = p && currentDay(p)
  if (!p || !cur) return
  const o = p.days.find((d) => d.week === other.week && d.dayNo === other.dayNo)
  if (!o || o === cur) return
  await save(db, p, p.days.map((d) => (d === cur ? { ...d, routineId: o.routineId, date: today } : d === o ? { ...d, routineId: cur.routineId } : d)))
}

/** Missed day: leaves it undone and moves on to the next day of the plan. */
export async function skipCurrentDay(db: GymDb, id: string): Promise<void> {
  const p = await db.programs.get(id)
  if (!p) return
  const sorted = [...p.days].sort(byPos)
  const idx = sorted.findIndex((d) => d.week === p.currentPos.week && d.dayNo === p.currentPos.dayNo)
  const next = sorted[idx + 1]
  await db.programs.update(id, next ? { currentPos: { week: next.week, dayNo: next.dayNo } } : { active: false })
}

export async function setTrainer(db: GymDb, id: string, trainer: string): Promise<void> {
  await db.programs.update(id, { trainer: trainer.trim() || undefined })
}
