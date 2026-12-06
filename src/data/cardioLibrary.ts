import type { LibraryExercise } from './libraryTypes'

const cardio = (slug: string, name: string, equipment: string, steps: string[], aliases: string[] = []): LibraryExercise => ({
  libId: `lib:cardio-${slug}`,
  name,
  group: 'cardio',
  equipment,
  category: 'cardio',
  level: 'beginner',
  primary: ['cardiovascular system'],
  secondary: [],
  steps,
  tips: [],
  mistakes: [],
  aliases,
  riskTags: [],
})

export const CARDIO_LIBRARY: LibraryExercise[] = [
  cardio('walk', 'Walk', 'body only', ['Walk at a steady pace with relaxed shoulders.', 'Swing your arms naturally and keep your head up.', 'Slow down gradually for the last minute.'], ['walking', 'brisk walk']),
  cardio('run', 'Run', 'body only', ['Start with a few minutes of easy walking.', 'Run at a pace where you can still talk in short sentences.', 'Finish with a slow walk to cool down.'], ['running', 'jog', 'jogging']),
  cardio('cycle', 'Cycle', 'machine', ['Adjust the seat so your knee is slightly bent at the bottom.', 'Pedal at a steady cadence.', 'Reduce resistance for the last minutes.'], ['cycling', 'bike', 'stationary bike']),
  cardio('row', 'Row', 'machine', ['Push with your legs first, then lean back and pull the handle to your chest.', 'Reverse the order to return.', 'Keep a steady, smooth rhythm.'], ['rowing', 'rowing machine']),
  cardio('swim', 'Swim', 'other', ['Warm up with easy laps.', 'Swim at a steady pace, breathing regularly.', 'Finish with easy laps.'], ['swimming']),
  cardio('elliptical', 'Elliptical', 'machine', ['Stand tall and hold the handles lightly.', 'Move in a smooth oval motion.', 'Keep your weight over your feet.'], ['cross trainer']),
  cardio('stairs', 'Stair climber', 'machine', ['Stand upright and avoid leaning on the rails.', 'Step at a steady pace.', 'Keep your whole foot on each step.'], ['stair climber', 'stairs', 'step machine']),
  cardio('jump-rope', 'Jump rope', 'other', ['Hold the handles at hip height.', 'Turn the rope with your wrists and jump low.', 'Land softly on the balls of your feet.'], ['skipping', 'skipping rope']),
  cardio('hiit', 'HIIT', 'body only', ['Warm up for five minutes.', 'Alternate short hard efforts with rest, for example 30 seconds hard and 30 seconds easy.', 'Cool down for five minutes.'], ['interval training']),
]
