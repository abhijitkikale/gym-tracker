export const MUSCLE_LABELS: Record<string, string> = {
  abdominals: 'Abdominals',
  abductors: 'Abductors',
  adductors: 'Adductors',
  biceps: 'Biceps',
  calves: 'Calves',
  chest: 'Chest',
  forearms: 'Forearms',
  glutes: 'Glutes',
  hamstrings: 'Hamstrings',
  lats: 'Lats',
  'lower back': 'Lower back',
  'middle back': 'Middle back',
  neck: 'Neck',
  quadriceps: 'Quadriceps',
  shoulders: 'Shoulders',
  traps: 'Traps',
  triceps: 'Triceps',
}

export const muscleLabel = (m: string): string => MUSCLE_LABELS[m] ?? m.charAt(0).toUpperCase() + m.slice(1)

export type FigureView = 'front' | 'back'

/** Which figure(s) a muscle is drawn on. */
export const MUSCLE_VIEWS: Record<string, FigureView[]> = {
  abdominals: ['front'],
  abductors: ['back'],
  adductors: ['front'],
  biceps: ['front'],
  calves: ['front', 'back'],
  chest: ['front'],
  forearms: ['front', 'back'],
  glutes: ['back'],
  hamstrings: ['back'],
  lats: ['back'],
  'lower back': ['back'],
  'middle back': ['back'],
  neck: ['front', 'back'],
  quadriceps: ['front'],
  shoulders: ['front', 'back'],
  traps: ['back'],
  triceps: ['back'],
}

/** The single view that shows most of the given muscles (front on a tie). */
export function bestView(muscles: string[]): FigureView {
  let front = 0
  let back = 0
  for (const m of muscles) {
    const v = MUSCLE_VIEWS[m] ?? []
    if (v.includes('front')) front++
    if (v.includes('back')) back++
  }
  return back > front ? 'back' : 'front'
}

/** The muscle people usually train on the same day: chest with triceps on push day, back with biceps on pull day. */
export const PAIRED_MUSCLE: Record<string, string> = {
  chest: 'triceps',
  triceps: 'chest',
  shoulders: 'triceps',
  lats: 'biceps',
  'middle back': 'biceps',
  traps: 'biceps',
  'lower back': 'biceps',
  biceps: 'lats',
  quadriceps: 'hamstrings',
  hamstrings: 'quadriceps',
}
