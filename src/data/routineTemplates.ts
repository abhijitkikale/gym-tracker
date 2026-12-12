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

const cardioDay = (name: string, ...items: RoutineItem[]) => ({ name, items })
const base = (id: string) => ROUTINE_TEMPLATES.find((t) => t.id === id)!
/** Cardio items use the rep fields as minutes. */
const withCardio = (from: string, t: Pick<RoutineTemplate, 'id' | 'name' | 'description' | 'why'>, extra: { name: string; items: RoutineItem[] }[]): RoutineTemplate => {
  const b = base(from)
  return { ...b, ...t, daysPerWeek: b.daysPerWeek + extra.length, routines: [...b.routines, ...extra] }
}

ROUTINE_TEMPLATES.push(
  withCardio(
    'ppl-3',
    { id: 'ppl-cardio-4', name: 'Push / Pull / Legs + cardio, 4 days', description: 'Push, pull and legs plus one cardio day.', why: 'The strength split builds muscle while the cardio day looks after your heart and helps with fat loss.' },
    [cardioDay('Cardio', it('cardio-cycle', 'Cycling', 1, 20, 30), it('cardio-walk', 'Walking', 1, 10, 15))],
  ),
  withCardio(
    'upper-lower-4',
    { id: 'upper-lower-cardio-5', name: 'Upper / Lower + cardio, 5 days', description: 'Two upper and two lower days plus one cardio day.', why: 'Four strength days train each muscle twice a week, and the fifth day adds steady cardio.' },
    [cardioDay('Cardio', it('cardio-run', 'Running', 1, 20, 30), it('cardio-walk', 'Walking', 1, 10, 15))],
  ),
  withCardio(
    'full-body-3',
    { id: 'full-body-cardio-4', name: 'Full body + cardio, 4 days', description: 'Three full-body days plus one cardio day.', why: 'Full-body sessions are simple and balanced, and one cardio day adds fitness without taking much recovery.' },
    [cardioDay('Cardio', it('cardio-elliptical', 'Elliptical', 1, 20, 30))],
  ),
  withCardio(
    'full-body-3',
    { id: 'fat-loss-5', name: 'Fat loss, 5 days', description: 'Three full-body days, one steady cardio day and one interval day.', why: 'Strength sessions keep your muscle while two cardio days raise the calories you burn each week.' },
    [cardioDay('Steady cardio', it('cardio-walk', 'Walking', 1, 30, 45)), cardioDay('Intervals', it('cardio-hiit', 'HIIT', 1, 15, 20))],
  ),
  withCardio(
    'home-dumbbell-3',
    { id: 'home-cardio-4', name: 'Home dumbbells + cardio, 4 days', description: 'Three dumbbell days plus one cardio day, no gym needed.', why: 'Dumbbell workouts at home with a walk, run or skipping day to build stamina.' },
    [cardioDay('Cardio', it('cardio-jump-rope', 'Jump rope', 1, 10, 15), it('cardio-walk', 'Walking', 1, 15, 20))],
  ),
  withCardio(
    'home-dumbbell-3',
    { id: 'home-cardio-5', name: 'Home fat loss, 5 days', description: 'Three dumbbell days plus two cardio days, no gym needed.', why: 'More cardio days for fat loss and stamina while keeping strength work at home.' },
    [cardioDay('Steady cardio', it('cardio-walk', 'Walking', 1, 30, 45)), cardioDay('Intervals', it('cardio-hiit', 'HIIT', 1, 15, 20))],
  ),
)

ROUTINE_TEMPLATES.push(
  {
    id: 'ppl-6',
    name: 'Push / Pull / Legs, 6 days',
    description: 'Push, pull and legs, run twice through the week.',
    why: 'Every muscle is trained twice a week with a day of focus each time. Best when you can train six days and recover well.',
    level: 'intermediate',
    daysPerWeek: 6,
    equipment: 'Full gym',
    routines: [
      ...base('ppl-3').routines.map((r) => ({ ...r, name: `${r.name} A` })),
      {
        name: 'Push B',
        items: [
          it('incline-dumbbell-press', 'Incline Dumbbell Press', 4, 8, 10),
          it('dumbbell-shoulder-press', 'Dumbbell Shoulder Press', 3, 8, 12),
          it('cable-crossover', 'Cable Crossover', 3, 12, 15, 60),
          it('front-dumbbell-raise', 'Front Dumbbell Raise', 3, 12, 15, 60),
          it('triceps-pushdown-rope-attachment', 'Triceps Pushdown (Rope)', 3, 10, 15, 60),
        ],
      },
      {
        name: 'Pull B',
        items: [
          it('pullups', 'Pull-Ups', 4, 6, 10, 120),
          it('one-arm-dumbbell-row', 'One-Arm Dumbbell Row', 3, 8, 12),
          it('face-pull', 'Face Pull', 3, 12, 15, 60),
          it('preacher-curl', 'Preacher Curl', 3, 8, 12, 60),
          it('dumbbell-shrug', 'Dumbbell Shrug', 3, 10, 15, 60),
        ],
      },
      {
        name: 'Legs B',
        items: [
          it('leg-press', 'Leg Press', 4, 10, 12),
          it('romanian-deadlift', 'Romanian Deadlift', 3, 8, 10, 120),
          it('goblet-squat', 'Goblet Squat', 3, 10, 12),
          it('lying-leg-curls', 'Lying Leg Curls', 3, 10, 12, 60),
          it('standing-calf-raises', 'Standing Calf Raises', 4, 12, 15, 60),
        ],
      },
    ],
  },
  {
    id: 'body-part-5',
    name: 'Body-part split, 5 days',
    description: 'One focus a day: chest, back, shoulders, arms and legs.',
    why: 'Each day is about one muscle group, with plenty of exercises for it. Good when you train five days and like a longer session.',
    level: 'intermediate',
    daysPerWeek: 5,
    equipment: 'Full gym',
    routines: [
      { name: 'Chest', items: [it('barbell-bench-press-medium-grip', 'Barbell Bench Press', 4, 6, 8, 120), it('incline-dumbbell-press', 'Incline Dumbbell Press', 3, 8, 12), it('incline-dumbbell-flyes', 'Incline Dumbbell Flyes', 3, 10, 12, 60), it('cable-crossover', 'Cable Crossover', 3, 12, 15, 60)] },
      { name: 'Back', items: [it('bent-over-barbell-row', 'Bent Over Barbell Row', 4, 6, 8, 120), it('wide-grip-lat-pulldown', 'Wide-Grip Lat Pulldown', 3, 8, 10), it('seated-cable-rows', 'Seated Cable Rows', 3, 8, 12), it('one-arm-dumbbell-row', 'One-Arm Dumbbell Row', 3, 8, 12)] },
      { name: 'Shoulders', items: [it('barbell-shoulder-press', 'Barbell Shoulder Press', 4, 6, 10, 120), it('side-lateral-raise', 'Side Lateral Raise', 4, 12, 15, 60), it('reverse-flyes', 'Reverse Flyes', 3, 12, 15, 60), it('barbell-shrug', 'Barbell Shrug', 3, 10, 12, 60)] },
      { name: 'Arms', items: [it('barbell-curl', 'Barbell Curl', 3, 8, 12, 60), it('hammer-curls', 'Hammer Curls', 3, 10, 12, 60), it('triceps-pushdown', 'Triceps Pushdown', 3, 10, 12, 60), it('ez-bar-skullcrusher', 'EZ-Bar Skullcrusher', 3, 8, 12, 60)] },
      { name: 'Legs', items: [it('barbell-squat', 'Barbell Squat', 4, 5, 8, 150), it('romanian-deadlift', 'Romanian Deadlift', 3, 6, 10, 120), it('leg-press', 'Leg Press', 3, 10, 12), it('lying-leg-curls', 'Lying Leg Curls', 3, 10, 12, 60), it('standing-calf-raises', 'Standing Calf Raises', 4, 10, 15, 60)] },
    ],
  },
)
