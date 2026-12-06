import type { RiskTag } from './libraryTypes'

export const DISCLAIMER =
  'General information, not medical advice. Check with a doctor or qualified trainer if you have an injury or condition.'

export const RISK_LABELS: Record<RiskTag, string> = {
  lumbar_load: 'Loads the lower back',
  knee_shear: 'Stresses the knees',
  overhead_shoulder: 'Overhead shoulder position',
  wrist_load: 'Loads the wrists',
  high_impact: 'High impact on joints',
  neck_load: 'Loads the neck',
  balance_risk: 'Needs good balance',
  heavy_axial: 'Heavy load through the spine',
}

export type InjuryArea = 'lower_back' | 'knee' | 'shoulder' | 'wrist' | 'neck' | 'ankle_foot' | 'hip'

export const INJURY_TAGS: Record<InjuryArea, RiskTag[]> = {
  lower_back: ['lumbar_load', 'heavy_axial'],
  knee: ['knee_shear', 'high_impact'],
  shoulder: ['overhead_shoulder'],
  wrist: ['wrist_load'],
  neck: ['neck_load'],
  ankle_foot: ['high_impact', 'balance_risk'],
  hip: ['heavy_axial', 'balance_risk'],
}

/** The tags of an exercise that clash with the injuries a person listed. */
export function flagsFor(tags: RiskTag[], injuries: InjuryArea[]): RiskTag[] {
  const risky = new Set(injuries.flatMap((i) => INJURY_TAGS[i] ?? []))
  return tags.filter((t) => risky.has(t))
}

interface TagInput {
  name: string
  equipment: string
  category: string
  primary: string[]
  secondary: string[]
  mechanic?: string
}

const has = (re: RegExp, s: string) => re.test(s)

/** General, rule-based tags from the name, equipment, category and muscles. Not medical advice. */
export function deriveRiskTags(e: TagInput): RiskTag[] {
  const n = e.name.toLowerCase()
  const barbell = e.equipment === 'barbell'
  const out = new Set<RiskTag>()

  const squatLike = has(/squat|lunge|step-up|step up|pistol|sissy|leg extension|leg press/, n)
  if (squatLike && !has(/hack squat machine|leg extension/, n) && has(/squat|lunge|step|pistol|sissy|leg press/, n)) out.add('knee_shear')
  if (has(/leg extension/, n)) out.add('knee_shear')
  if (has(/jump|hop|bound/, n) && has(/squat|lunge|box/, n)) out.add('knee_shear')

  if (e.primary.includes('lower back') || has(/deadlift|good morning|bent over|hyperextension|back extension|superman|clean|snatch|jerk|rack pull|stiff/, n)) {
    out.add('lumbar_load')
  }
  if (barbell && has(/squat/, n)) out.add('lumbar_load')

  if (barbell && has(/squat|deadlift|good morning|clean|snatch|jerk|military|overhead|lunge|bent over|rack pull/, n)) {
    out.add('heavy_axial')
  }

  if (has(/overhead|military|shoulder press|arnold|behind the neck|handstand|snatch|jerk|push press|upright row/, n) || (e.primary.includes('shoulders') && has(/press/, n))) {
    out.add('overhead_shoulder')
  }

  if (has(/push-up|pushup|plank|handstand|burpee|bear crawl|mountain climber|front squat|clean|rack/, n)) out.add('wrist_load')

  if (e.category === 'plyometrics' || has(/jump|burpee|hop|bound|sprint|plyo|clap/, n)) out.add('high_impact')

  if (e.primary.includes('neck') || has(/neck|shrug|headstand|wrestler/, n)) out.add('neck_load')

  if (has(/single.?leg|one.?leg|pistol|bosu|stability ball|balance|step-up|step up|lunge|handstand/, n) || e.equipment === 'exercise ball') {
    out.add('balance_risk')
  }

  return [...out]
}
