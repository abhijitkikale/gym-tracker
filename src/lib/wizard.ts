import type { Profile } from '../db/types'
import { ROUTINE_TEMPLATES } from '../data/routineTemplates'

export interface Answers {
  name?: string
  sex?: 'male' | 'female'
  birthYear?: number
  weightUnit?: 'kg' | 'lb'
  lengthUnit?: 'cm' | 'in'
  heightCm?: number
  weightKg?: number
  fitnessGoals?: string[]
  level?: 'beginner' | 'intermediate' | 'advanced'
  daysPerWeek?: number
  equipment?: string[]
  injuries?: string[]
}

export const GOALS = [
  { id: 'strength', label: 'Get stronger' },
  { id: 'muscle', label: 'Build muscle' },
  { id: 'fat_loss', label: 'Lose fat' },
  { id: 'fitness', label: 'General fitness' },
  { id: 'endurance', label: 'Improve stamina' },
  { id: 'weight_gain', label: 'Gain weight' },
  { id: 'flexibility', label: 'Stay flexible and mobile' },
  { id: 'health', label: 'Stay healthy' },
]
export const EQUIPMENT = [
  { id: 'gym', label: 'Full gym' },
  { id: 'home', label: 'Dumbbells at home' },
]
export const INJURY_OPTIONS = [
  { id: 'lower_back', label: 'Lower back' },
  { id: 'knee', label: 'Knee' },
  { id: 'shoulder', label: 'Shoulder' },
  { id: 'wrist', label: 'Wrist' },
  { id: 'neck', label: 'Neck' },
  { id: 'ankle_foot', label: 'Ankle or foot' },
  { id: 'hip', label: 'Hip' },
]

export interface Recommendation {
  templateId: string
  reason: string
}

/** Picks a built-in template from the answers; always returns one. */
export function recommendTemplate(a: Answers): Recommendation {
  const days = a.daysPerWeek ?? 3
  const eq = a.equipment ?? []
  const homeOnly = eq.length > 0 && !eq.includes('gym')
  if (homeOnly && days >= 5) return { templateId: 'home-cardio-5', reason: 'You train at home five days a week: three dumbbell days plus two cardio days.' }
  if (homeOnly) return { templateId: 'home-dumbbell-3', reason: 'You train at home with dumbbells, so this plan needs nothing else.' }
  if (days >= 5) {
    return a.level === 'beginner'
      ? { templateId: 'upper-lower-cardio-5', reason: 'Five days a week: four strength days plus one cardio day, easy on a beginner.' }
      : { templateId: days >= 6 ? 'ppl-6' : 'body-part-5', reason: days >= 6 ? 'Six days fit push, pull and legs twice a week.' : 'Five days fit one muscle focus a day, with plenty of exercises for each.' }
  }
  if (days <= 2) return { templateId: 'full-body-3', reason: 'With two days a week, full-body sessions train every muscle each time you go.' }
  if (a.level === 'beginner') {
    return { templateId: 'beginner-machines-3', reason: 'Machines are the easiest way to learn the movements safely while you build a base.' }
  }
  if (days >= 4) return { templateId: 'upper-lower-4', reason: 'Four days fit an upper and lower split, training each muscle twice a week.' }
  if (days === 3 && (a.level === 'intermediate' || a.level === 'advanced')) {
    return { templateId: 'ppl-3', reason: 'Three days fit push, pull and legs, with each session focused on a few muscles.' }
  }
  return { templateId: 'full-body-3', reason: 'Three full-body days a week is a simple, balanced plan.' }
}

const CARDIO_VARIANT: Record<string, string> = {
  'ppl-3': 'ppl-cardio-4',
  'upper-lower-4': 'upper-lower-cardio-5',
  'full-body-3': 'full-body-cardio-4',
  'beginner-machines-3': 'full-body-cardio-4',
  'home-dumbbell-3': 'home-cardio-4',
}
const ALT: Record<string, string> = {
  'ppl-3': 'full-body-3',
  'upper-lower-4': 'ppl-cardio-4',
  'full-body-3': 'ppl-3',
  'beginner-machines-3': 'full-body-3',
  'home-dumbbell-3': 'home-cardio-5',
}

/** Three different plans to choose from: the best fit, one with cardio, and another way to split the week. */
export function recommendTemplates(a: Answers): Recommendation[] {
  const best = recommendTemplate(a)
  const home = !!a.equipment?.length && !a.equipment.includes('gym')
  const wantsCardio = !!a.fitnessGoals?.some((g) => ['fat_loss', 'endurance', 'fitness', 'health'].includes(g))
  const out: Recommendation[] = [best]
  const add = (id: string | undefined, reason: string) => {
    if (id && !out.some((o) => o.templateId === id)) out.push({ templateId: id, reason })
  }
  const lossId = a.fitnessGoals?.includes('fat_loss') ? (home ? 'home-cardio-5' : 'fat-loss-5') : undefined
  const cardioId = CARDIO_VARIANT[best.templateId]
  if (wantsCardio) {
    add(lossId, 'Built around fat loss: strength days plus two cardio days.')
    add(cardioId, 'Adds a cardio day for stamina and heart health.')
  } else {
    add(cardioId, 'The same plan with a cardio day added.')
    add(lossId, 'Built around fat loss: strength days plus two cardio days.')
  }
  add(ALT[best.templateId], 'A different way to split your week if you prefer it.')
  add(home ? 'home-cardio-5' : 'full-body-3', 'Another option to compare.')
  add(home ? 'home-dumbbell-3' : 'ppl-3', 'Another option to compare.')
  const days = a.daysPerWeek ?? 3
  if (days >= 5) {
    // Five or more days: never offer a plan with fewer than five.
    const long = ROUTINE_TEMPLATES.filter((t) => t.daysPerWeek >= 5 && (home ? t.equipment !== 'Full gym' : t.equipment === 'Full gym' || t.id === 'fat-loss-5' || t.id === 'upper-lower-cardio-5'))
    const kept = out.filter((o) => (ROUTINE_TEMPLATES.find((t) => t.id === o.templateId)?.daysPerWeek ?? 0) >= 5)
    for (const t of long) if (kept.length < 3 && !kept.some((k) => k.templateId === t.id)) kept.push({ templateId: t.id, reason: 'Another plan for five or more days a week.' })
    return kept.slice(0, 3)
  }
  return out.slice(0, 3)
}

/** The wizard is for new profiles only: never for one that was done or skipped, or that already holds data. */
export function needsWizard(profile: Pick<Profile, 'onboarded'>, hasData: boolean): boolean {
  return profile.onboarded !== true && !hasData
}

export const validHeightCm = (v: number): boolean => Number.isFinite(v) && v >= 50 && v <= 260
export const validWeightKg = (v: number): boolean => Number.isFinite(v) && v >= 20 && v <= 400
