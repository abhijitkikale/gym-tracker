import { PLATE_SETS, platesPerSide } from '../lib/plates'
import type { WeightUnit } from '../lib/units'
import { parsePositive } from '../lib/validate'

/** Shows the plates to load on each side for the weight typed in the weight field. */
export default function PlateCalculator({ unit, weightText }: { unit: WeightUnit; weightText: string }) {
  const { bar, plates } = PLATE_SETS[unit]
  const target = parsePositive(weightText, 1000)
  return (
    <details className="plate-calc">
      <summary>Plate calculator</summary>
      {target === null ? (
        <p className="muted">Type a weight above to see the plates for a {bar} {unit} bar.</p>
      ) : (
        (() => {
          const r = platesPerSide(target, bar, plates)
          if (r.belowBar) return <p className="muted">That is lighter than the {bar} {unit} bar.</p>
          return (
            <p>
              Each side: {r.plates.length ? r.plates.join(' + ') : 'no plates'} ({bar} {unit} bar)
              {r.remainder > 0 && <span className="muted"> · {r.remainder} {unit} cannot be made with standard plates</span>}
            </p>
          )
        })()
      )}
    </details>
  )
}
