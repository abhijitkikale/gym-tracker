import Model from 'react-body-highlighter'
import { muscleLabel } from '../lib/muscles'
import { PARTS } from './BodyMap'

const HEAT = ['#5b1a1f', '#8f1c23', '#d0232b', '#ff5a62']

/** Front and back body coloured by training. `levels` is muscle -> 1 (a little) to 4 (most).
 *  Body drawing: react-body-highlighter (MIT licence). */
export default function HeatBody({ levels }: { levels: Record<string, number> }) {
  const data = Object.entries(levels)
    .filter(([m]) => PARTS[m]?.length)
    .map(([m, frequency]) => ({ name: m, muscles: PARTS[m], frequency }))
  const common = { data, highlightedColors: HEAT, bodyColor: '#2a2a36', style: { width: '46%', padding: 0 } }
  return (
    <div className="heat-body" role="img" aria-label={`Muscles worked: ${Object.keys(levels).map(muscleLabel).join(', ')}`}>
      <Model type="anterior" {...common} />
      <Model type="posterior" {...common} />
    </div>
  )
}
