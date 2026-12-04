export type BodyPart =
  | 'neck' | 'shoulders' | 'chest' | 'waist' | 'belly' | 'hip'
  | 'arm_L' | 'arm_R' | 'forearm_L' | 'forearm_R'
  | 'thigh_L' | 'thigh_R' | 'calf_L' | 'calf_R'

export type VitalKey = 'weight' | 'bodyFat' | 'leanMass'
export type ReadingKey = BodyPart | VitalKey

export const BODY_PARTS: { key: BodyPart; label: string }[] = [
  { key: 'neck', label: 'Neck' },
  { key: 'shoulders', label: 'Shoulders' },
  { key: 'chest', label: 'Chest' },
  { key: 'waist', label: 'Waist' },
  { key: 'belly', label: 'Belly' },
  { key: 'hip', label: 'Hip' },
  { key: 'arm_L', label: 'Left arm' },
  { key: 'arm_R', label: 'Right arm' },
  { key: 'forearm_L', label: 'L forearm' },
  { key: 'forearm_R', label: 'R forearm' },
  { key: 'thigh_L', label: 'L thigh' },
  { key: 'thigh_R', label: 'R thigh' },
  { key: 'calf_L', label: 'L calf' },
  { key: 'calf_R', label: 'R calf' },
]

export type GoalStatus = 'none' | 'within' | 'outside'

/** Inclusive tolerance check, epsilon-safe for float noise. */
export function goalStatus(latestCm: number | null, goalCm: number | null, toleranceCm: number): GoalStatus {
  if (latestCm === null || goalCm === null) return 'none'
  return Math.abs(latestCm - goalCm) <= toleranceCm + 1e-9 ? 'within' : 'outside'
}
