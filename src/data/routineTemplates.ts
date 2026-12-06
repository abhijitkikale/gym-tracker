import type { RoutineItem } from '../db/types'

export interface RoutineTemplate {
  id: string
  name: string
  description: string
  /** Plain "why this plan" text. */
  why: string
  level: 'beginner' | 'intermediate'
  daysPerWeek: number
  equipment: string
  routines: { name: string; items: RoutineItem[] }[]
}

const it = (lib: string, name: string, sets: number, repsMin: number, repsMax: number, restSec = 90): RoutineItem => ({
  libId: `lib:${lib}`,
  name,
  sets,
  repsMin,
  repsMax,
  restSec,
})

export const ROUTINE_TEMPLATES: RoutineTemplate[] = [
  {
    id: 'upper-lower-4',
    name: 'Upper / Lower, 4 days',
    description: 'Four days a week, two upper and two lower sessions.',
    why: 'Each muscle is trained twice a week with heavy compound lifts first, which builds strength and size while leaving a rest day between similar sessions.',
    level: 'intermediate',
    daysPerWeek: 4,
    equipment: 'Full gym',
    routines: [
      {
        name: 'Upper A',
        items: [
          it('barbell-bench-press-medium-grip', 'Barbell Bench Press', 4, 5, 6, 120),
          it('bent-over-barbell-row', 'Bent Over Barbell Row', 4, 6, 8, 120),
          it('wide-grip-lat-pulldown', 'Wide-Grip Lat Pulldown', 3, 6, 8),
          it('barbell-shoulder-press', 'Barbell Shoulder Press', 3, 8, 10),
          it('triceps-pushdown', 'Triceps Pushdown', 2, 8, 12, 60),
        ],
      },
      {
        name: 'Lower A',
        items: [
          it('barbell-squat', 'Barbell Squat', 4, 5, 6, 150),
          it('romanian-deadlift', 'Romanian Deadlift', 3, 6, 8, 120),
          it('leg-press', 'Leg Press', 3, 8, 10),
          it('lying-leg-curls', 'Lying Leg Curls', 3, 10, 12, 60),
          it('standing-calf-raises', 'Standing Calf Raises', 3, 10, 15, 60),
        ],
      },
      {
        name: 'Upper B',
        items: [
          it('dumbbell-shoulder-press', 'Dumbbell Shoulder Press', 4, 6, 8, 120),
          it('incline-dumbbell-press', 'Incline Dumbbell Press', 3, 8, 10),
          it('seated-cable-rows', 'Seated Cable Rows', 3, 8, 10),
          it('hammer-curls', 'Hammer Curls', 3, 8, 12, 60),
          it('ez-bar-skullcrusher', 'EZ-Bar Skullcrusher', 3, 8, 12, 60),
        ],
      },
      {
        name: 'Lower B',
        items: [
          it('barbell-deadlift', 'Barbell Deadlift', 3, 5, 5, 180),
          it('hack-squat', 'Hack Squat', 3, 8, 10),
          it('barbell-hip-thrust', 'Barbell Hip Thrust', 3, 8, 12),
          it('leg-extensions', 'Leg Extensions', 3, 10, 12, 60),
          it('standing-calf-raises', 'Standing Calf Raises', 3, 10, 15, 60),
        ],
      },
    ],
  },
  {
    id: 'ppl-3',
    name: 'Push / Pull / Legs, 3 days',
    description: 'Three sessions: pushing, pulling and legs.',
    why: 'Grouping muscles that work together keeps each session focused. Run it three days a week, or repeat it for six if you recover well.',
    level: 'intermediate',
    daysPerWeek: 3,
    equipment: 'Full gym',
    routines: [
      {
        name: 'Push',
        items: [
          it('barbell-bench-press-medium-grip', 'Barbell Bench Press', 4, 6, 8, 120),
          it('barbell-shoulder-press', 'Barbell Shoulder Press', 3, 8, 10),
          it('incline-dumbbell-press', 'Incline Dumbbell Press', 3, 8, 12),
          it('side-lateral-raise', 'Side Lateral Raise', 3, 12, 15, 60),
          it('triceps-pushdown', 'Triceps Pushdown', 3, 10, 12, 60),
        ],
      },
      {
        name: 'Pull',
        items: [
          it('bent-over-barbell-row', 'Bent Over Barbell Row', 4, 6, 8, 120),
          it('wide-grip-lat-pulldown', 'Wide-Grip Lat Pulldown', 3, 8, 10),
          it('seated-cable-rows', 'Seated Cable Rows', 3, 8, 12),
          it('barbell-curl', 'Barbell Curl', 3, 8, 12, 60),
          it('hammer-curls', 'Hammer Curls', 2, 10, 12, 60),
        ],
      },
      {
        name: 'Legs',
        items: [
          it('barbell-squat', 'Barbell Squat', 4, 5, 8, 150),
          it('romanian-deadlift', 'Romanian Deadlift', 3, 6, 10, 120),
          it('leg-press', 'Leg Press', 3, 10, 12),
          it('lying-leg-curls', 'Lying Leg Curls', 3, 10, 12, 60),
          it('standing-calf-raises', 'Standing Calf Raises', 4, 10, 15, 60),
        ],
      },
    ],
  },
  {
    id: 'full-body-3',
    name: 'Full body, 3 days',
    description: 'Three whole-body sessions a week.',
    why: 'Training every muscle three times a week with fewer exercises per session is simple, efficient and forgiving if you miss a day.',
    level: 'beginner',
    daysPerWeek: 3,
    equipment: 'Full gym',
    routines: [
      {
        name: 'Full body A',
        items: [
          it('barbell-squat', 'Barbell Squat', 3, 6, 8, 120),
          it('barbell-bench-press-medium-grip', 'Barbell Bench Press', 3, 6, 8, 120),
          it('bent-over-barbell-row', 'Bent Over Barbell Row', 3, 8, 10),
          it('plank', 'Plank', 2, 1, 1, 60),
        ],
      },
      {
        name: 'Full body B',
        items: [
          it('romanian-deadlift', 'Romanian Deadlift', 3, 6, 8, 120),
          it('dumbbell-shoulder-press', 'Dumbbell Shoulder Press', 3, 8, 10),
          it('wide-grip-lat-pulldown', 'Wide-Grip Lat Pulldown', 3, 8, 10),
          it('crunches', 'Crunches', 2, 12, 15, 60),
        ],
      },
      {
        name: 'Full body C',
        items: [
          it('leg-press', 'Leg Press', 3, 8, 12),
          it('incline-dumbbell-press', 'Incline Dumbbell Press', 3, 8, 12),
          it('seated-cable-rows', 'Seated Cable Rows', 3, 8, 12),
          it('dumbbell-bicep-curl', 'Dumbbell Bicep Curl', 2, 10, 12, 60),
        ],
      },
    ],
  },
  {
    id: 'home-dumbbell-3',
    name: 'Home dumbbells, 3 days',
    description: 'A pair of dumbbells is enough.',
    why: 'Dumbbell versions of the main movement patterns, so you can train anywhere with very little equipment.',
    level: 'beginner',
    daysPerWeek: 3,
    equipment: 'Dumbbells',
    routines: [
      {
        name: 'Home A',
        items: [
          it('dumbbell-bench-press', 'Dumbbell Bench Press', 3, 8, 12),
          it('one-arm-dumbbell-row', 'One-Arm Dumbbell Row', 3, 8, 12),
          it('dumbbell-squat', 'Dumbbell Squat', 3, 10, 15),
          it('dumbbell-bicep-curl', 'Dumbbell Bicep Curl', 2, 10, 12, 60),
        ],
      },
      {
        name: 'Home B',
        items: [
          it('dumbbell-shoulder-press', 'Dumbbell Shoulder Press', 3, 8, 12),
          it('bodyweight-walking-lunge', 'Walking Lunge', 3, 10, 12),
          it('pushups', 'Push-Ups', 3, 8, 15, 60),
          it('crunches', 'Crunches', 3, 12, 20, 45),
        ],
      },
    ],
  },
  {
    id: 'beginner-machines-3',
    name: 'Beginner machines, 3 days',
    description: 'Mostly machines and cables, easy to learn.',
    why: 'Machines guide the movement, so you can learn the gym safely and build a base before moving to free weights.',
    level: 'beginner',
    daysPerWeek: 3,
    equipment: 'Machines and cables',
    routines: [
      {
        name: 'Machines A',
        items: [
          it('leg-press', 'Leg Press', 3, 10, 12),
          it('wide-grip-lat-pulldown', 'Wide-Grip Lat Pulldown', 3, 10, 12),
          it('machine-shoulder-military-press', 'Machine Shoulder Press', 3, 10, 12),
          it('butterfly', 'Butterfly', 2, 12, 15, 60),
        ],
      },
      {
        name: 'Machines B',
        items: [
          it('lying-leg-curls', 'Lying Leg Curls', 3, 10, 12, 60),
          it('seated-cable-rows', 'Seated Cable Rows', 3, 10, 12),
          it('triceps-pushdown', 'Triceps Pushdown', 3, 10, 12, 60),
          it('leg-extensions', 'Leg Extensions', 3, 10, 12, 60),
        ],
      },
    ],
  },
]
