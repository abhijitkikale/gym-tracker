import type { MuscleGroup } from '../db/types'

export type RiskTag =
  | 'lumbar_load'
  | 'knee_shear'
  | 'overhead_shoulder'
  | 'wrist_load'
  | 'high_impact'
  | 'neck_load'
  | 'balance_risk'
  | 'heavy_axial'

export interface LibraryExercise {
  /** 'lib:<slug>' */
  libId: string
  name: string
  group: MuscleGroup
  equipment: string
  category: string
  level: 'beginner' | 'intermediate' | 'expert'
  force?: string
  mechanic?: string
  primary: string[]
  secondary: string[]
  steps: string[]
  tips: string[]
  mistakes: string[]
  aliases: string[]
  riskTags: RiskTag[]
}
