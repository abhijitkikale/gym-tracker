import type { MuscleGroup } from '../db/types'

/** Kinds of training day a routine can be labelled with. `groups` narrows the exercise suggestions. */
export const DAY_TYPES: { id: string; label: string; groups: MuscleGroup[] }[] = [
  { id: 'push', label: 'Push', groups: ['chest', 'shoulders', 'triceps'] },
  { id: 'pull', label: 'Pull', groups: ['back', 'biceps', 'forearms'] },
  { id: 'legs', label: 'Legs', groups: ['legs', 'glutes', 'calves'] },
  { id: 'upper', label: 'Upper body', groups: ['chest', 'back', 'shoulders', 'biceps', 'triceps'] },
  { id: 'lower', label: 'Lower body', groups: ['legs', 'glutes', 'calves'] },
  { id: 'full', label: 'Full body', groups: [] },
  { id: 'cardio', label: 'Cardio', groups: ['cardio'] },
  { id: 'other', label: 'Other', groups: [] },
]

export const dayTypeLabel = (id?: string): string => DAY_TYPES.find((d) => d.id === id)?.label ?? ''
export const dayTypeGroups = (id?: string): MuscleGroup[] => DAY_TYPES.find((d) => d.id === id)?.groups ?? []
