import type { Profile } from '../db/types'

const LINES: Record<string, string[]> = {
  strength: ['Strong is built one heavy rep at a time.', 'Add a little weight. Stay patient.', 'Every set today is a stronger you tomorrow.'],
  muscle: ['Muscle is built by showing up and pushing a little harder.', 'Eat, train, sleep, repeat.', 'One more good rep is how muscle grows.'],
  fat_loss: ['Small steps every day add up to big change.', 'Consistency beats perfect. Move today.', 'You do not need a perfect day, just a good one.'],
  fitness: ['Fit today, fitter tomorrow.', 'Move well, feel well.', 'Show up. The rest follows.'],
  endurance: ['Go steady. Stamina grows mile by mile.', 'A little further than last time.', 'Breathe, pace, keep going.'],
  weight_gain: ['Train hard, eat well, rest well.', 'Growth needs fuel. Feed the work.', 'Steady gain beats a rush.'],
  flexibility: ['Loose and strong moves better.', 'Stretch a little, every day.', 'Mobility today keeps you training for years.'],
  health: ['Look after your body. It looks after you.', 'A healthy habit today is a gift to later.', 'Small healthy choices, every day.'],
  default: ['Stronger than yesterday.', 'Show up today.', 'One workout at a time.'],
}

/** A short greeting, using the name and the first goal the person chose. The line changes each day. */
export function greeting(profile: Pick<Profile, 'name' | 'fitnessGoals' | 'goalText'>, now = new Date()): { title: string; line: string } {
  const hour = now.getHours()
  const part = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const name = profile.name && profile.name !== 'Me' ? profile.name : ''
  const goal = profile.fitnessGoals?.find((g) => LINES[g]) ?? 'default'
  const list = LINES[goal]
  const day = Math.floor(now.getTime() / 86_400_000)
  return { title: name ? `${part}, ${name}` : part, line: profile.goalText?.trim() ? `Your goal: ${profile.goalText.trim()}` : list[day % list.length] }
}
