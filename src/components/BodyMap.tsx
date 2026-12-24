import Model, { type Muscle } from 'react-body-highlighter'
import { MUSCLE_LABELS } from '../lib/muscles'

/** Which parts of the picture belong to each of our muscles. */
export const PARTS: Record<string, Muscle[]> = {
  chest: ['chest'],
  shoulders: ['front-deltoids', 'back-deltoids'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  forearms: ['forearm'],
  abdominals: ['abs', 'obliques'],
  traps: ['trapezius'],
  lats: ['upper-back'],
  'middle back': [],
  'lower back': ['lower-back'],
  glutes: ['gluteal'],
  quadriceps: ['quadriceps'],
  hamstrings: ['hamstring'],
  calves: ['calves', 'left-soleus', 'right-soleus'],
  adductors: ['adductor'],
  abductors: ['abductors'],
  neck: ['neck'],
}

/** Our muscles in the order the body map lists them. The library dropdown uses the same list. */
export const MUSCLE_KEYS = Object.keys(PARTS)

/** Which exercise group (as stored on custom exercises) each muscle belongs to. */
export const MUSCLE_GROUP: Record<string, string> = {
  chest: 'chest', shoulders: 'shoulders', biceps: 'biceps', triceps: 'triceps', forearms: 'forearms',
  abdominals: 'core', traps: 'back', lats: 'back', 'middle back': 'back', 'lower back': 'back',
  glutes: 'glutes', quadriceps: 'legs', hamstrings: 'legs', adductors: 'legs', abductors: 'legs', calves: 'calves',
}

const OWNER = new Map<string, string>()
for (const [ours, parts] of Object.entries(PARTS)) for (const p of parts) OWNER.set(p, ours)

/** Tap a muscle on the front or back body to choose it. Tap again to clear.
 *  Body drawing: react-body-highlighter (MIT licence). */
export default function BodyMap({ selected, onPick }: { selected: string; onPick: (muscle: string) => void }) {
  const data = selected && PARTS[selected]?.length ? [{ name: selected, muscles: PARTS[selected] }] : []
  const tap = ({ muscle }: { muscle: Muscle }) => {
    const ours = OWNER.get(muscle)
    if (ours) onPick(ours === selected ? '' : ours)
  }
  const common = { data, onClick: tap, highlightedColors: ['#e11d2e'], bodyColor: '#c9ccd8', style: { width: '46%', padding: 0 } }
  return (
    <div className="body-map-wrap">
      <div className="body-map-row body-map-panel">
        <Model type="anterior" {...common} />
        <Model type="posterior" {...common} />
      </div>
      <div className="chip-row" role="group" aria-label="Muscles">
        {Object.keys(PARTS).map((m) => (
          <button key={m} type="button" aria-pressed={selected === m} onClick={() => onPick(selected === m ? '' : m)}>
            {MUSCLE_LABELS[m] ?? m}
          </button>
        ))}
      </div>
      <p className="credit">Body drawing: react-body-highlighter (MIT).</p>
    </div>
  )
}
