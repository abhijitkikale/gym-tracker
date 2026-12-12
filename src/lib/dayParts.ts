import type { LibraryExercise } from '../data/libraryTypes'

export interface PartSection {
  label: string
  items: LibraryExercise[]
}

interface Part {
  label: string
  muscle: string
  match: RegExp
}

/** Parts of each muscle that different exercises reach, so a day can cover them all. */
const PARTS: Record<string, Part[]> = {
  push: [
    { label: 'Upper chest', muscle: 'chest', match: /incline/i },
    { label: 'Middle chest', muscle: 'chest', match: /bench press|chest press|push-?up|floor press|machine press/i },
    { label: 'Lower chest', muscle: 'chest', match: /decline|dip/i },
    { label: 'Inner chest and stretch', muscle: 'chest', match: /fl[yi]|cross|pec deck|butterfly|svend/i },
    { label: 'Front shoulders', muscle: 'shoulders', match: /overhead|shoulder press|military|arnold|front raise|front dumbbell/i },
    { label: 'Side shoulders', muscle: 'shoulders', match: /lateral|side raise|upright/i },
    { label: 'Rear shoulders', muscle: 'shoulders', match: /rear|reverse|face pull/i },
    { label: 'Triceps long head (overhead)', muscle: 'triceps', match: /overhead|french|skull|lying/i },
    { label: 'Triceps outer and inner', muscle: 'triceps', match: /pushdown|kickback|close-grip|dip|extension/i },
  ],
  pull: [
    { label: 'Lats (width)', muscle: 'lats', match: /pulldown|pull-?up|chin|pullover/i },
    { label: 'Middle back (thickness)', muscle: 'middle back', match: /row/i },
    { label: 'Traps', muscle: 'traps', match: /shrug|upright/i },
    { label: 'Rear shoulders', muscle: 'shoulders', match: /rear|reverse|face pull/i },
    { label: 'Biceps', muscle: 'biceps', match: /curl/i },
    { label: 'Forearms', muscle: 'forearms', match: /wrist|farmer|hang|reverse curl/i },
  ],
  legs: [
    { label: 'Quads', muscle: 'quadriceps', match: /squat|leg press|extension|lunge|hack/i },
    { label: 'Hamstrings', muscle: 'hamstrings', match: /leg curl|romanian|stiff|good morning|deadlift/i },
    { label: 'Glutes', muscle: 'glutes', match: /thrust|bridge|kickback|glute|abduct/i },
    { label: 'Calves', muscle: 'calves', match: /calf|calves/i },
  ],
}
PARTS.lower = PARTS.legs
PARTS.upper = [...PARTS.push.slice(0, 4), PARTS.push[4], PARTS.push[5], ...PARTS.pull.slice(0, 2), PARTS.pull[4], PARTS.push[8]]

/** A few exercises for each part of the muscles in this day type. Common ones come first. */
export function suggestByPart(dayType: string | undefined, pool: LibraryExercise[], common: Set<string>, perPart = 3): PartSection[] {
  const parts = dayType ? PARTS[dayType] : undefined
  if (!parts) return []
  const used = new Set<string>()
  const out: PartSection[] = []
  for (const p of parts) {
    const hits = pool
      .filter((e) => e.level !== 'expert' && !used.has(e.libId) && e.primary.includes(p.muscle) && p.match.test(e.name))
      .sort((a, b) => Number(common.has(b.libId)) - Number(common.has(a.libId)) || a.name.length - b.name.length)
      .slice(0, perPart)
    hits.forEach((e) => used.add(e.libId))
    if (hits.length) out.push({ label: p.label, items: hits })
  }
  return out
}
