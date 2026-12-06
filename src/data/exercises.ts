import { SHARED_PROFILE_ID, type Exercise, type MuscleGroup } from '../db/types'

/** Names are taken verbatim from docs/exercise-library.md (cardio is added by the app). */
const NAMES: Record<MuscleGroup, string[]> = {
  chest: [
    'Flat barbell bench press',
    'Flat dumbbell press',
    'Incline barbell press',
    'Incline dumbbell press',
    'Pec fly',
    'Cable crossover',
    'Seated machine chest press',
    'Incline dumbbell fly',
  ],
  back: [
    'Lat pulldown, wide grip',
    'Lat pulldown, close grip',
    'Cable bent-over row',
    'Barbell row',
    'Single-arm row',
    'Cable pulldown',
    'Seated row',
    'Lying row',
    'Hyperextension',
    'Deadlift',
  ],
  shoulders: [
    'Barbell overhead press',
    'Machine overhead press',
    'Dumbbell overhead press',
    'Arnold press',
    'Dumbbell front raise',
    'Dumbbell lateral raise',
    'Cable single-arm lateral raise',
    'Machine lateral raise',
    'Upright row',
    'Dumbbell shrug',
    'Barbell shrug',
  ],
  biceps: ['Barbell curl', 'Dumbbell curl', 'Hammer curl', 'Cable curl', 'Preacher curl'],
  triceps: [
    'Skull crusher',
    'Two-hand overhead extension',
    'Single-arm extension',
    'Rope pushdown',
    'Cable bar pushdown',
    'Machine dips',
  ],
  legs: [
    'Barbell squat',
    'Hack squat',
    'Dumbbell squat',
    'Sumo squat',
    'Leg press',
    'Leg extension',
    'Leg curl',
    'Romanian deadlift (RDL)',
    'Hip thrust',
    'Glute kickback',
    'Adductor',
    'Abductor',
    'Calf raise',
    'Walking lunges',
    'Bulgarian split squat',
  ],
  cardio: ['Treadmill', 'Cycling', 'Rowing', 'Stair climber', 'Walking', 'Running'],
  // Finer groups arrive with the bundled library; existing starters keep their old groups.
  core: [],
  glutes: [],
  calves: [],
  forearms: [],
}

const slug = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** Stable id for a starter exercise, e.g. `chest-flat-barbell-bench-press`, `cardio-treadmill`. */
export const starterId = (group: MuscleGroup, name: string): string => `${group}-${slug(name)}`

export const STARTER_EXERCISES: Exercise[] = (Object.keys(NAMES) as MuscleGroup[]).flatMap((group) =>
  NAMES[group].map((name) => ({
    id: starterId(group, name),
    profileId: SHARED_PROFILE_ID,
    name,
    group,
    custom: false,
  })),
)
