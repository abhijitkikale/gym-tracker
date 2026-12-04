import { BODY_PARTS, goalStatus, type BodyPart, type GoalStatus } from '../lib/bodyParts'
import { photos } from '../assets/photos'
import { FIGURE_H, FIGURE_LABELS, FIGURE_MARKERS, FIGURE_W } from '../lib/figureMarkers'
import { cmToDisplay, type LengthUnit } from '../lib/units'

export interface FigureItem {
  key: BodyPart
  latestCm: number | null
  goalCm: number | null
}

interface Props {
  sex: 'male' | 'female'
  unit: LengthUnit
  toleranceCm: number
  items: FigureItem[]
  onSelect: (key: BodyPart) => void
}

const label = (k: BodyPart) => BODY_PARTS.find((p) => p.key === k)!.label

export function formatDiff(diff: number): string {
  const r = Math.round((diff + Number.EPSILON) * 10) / 10
  return r > 0 ? `+${r}` : String(r)
}

export function figureImage(sex: 'male' | 'female'): string {
  return sex === 'female' ? photos.figureFemale : photos.figureMale
}

// Chip column geometry in photo space (the chips sit in the dark margins either side of the person).
const CHIP_W = 170
const CHIP_PAD = 6

export default function BodyFigure({ sex, unit, toleranceCm, items, onSelect }: Props) {
  const byKey = new Map(items.map((i) => [i.key, i]))
  const markers = FIGURE_MARKERS[sex]

  const parts = BODY_PARTS.map(({ key }) => {
    const it = byKey.get(key)
    const latest = it?.latestCm ?? null
    const goal = it?.goalCm ?? null
    const status: GoalStatus = goalStatus(latest, goal, toleranceCm)
    const size = latest === null ? '--' : `${cmToDisplay(latest, unit)}`
    const name = latest === null ? `${label(key)} --` : `${label(key)} ${size} ${unit}`
    const diff =
      latest !== null && goal !== null ? formatDiff(cmToDisplay(latest, unit) - cmToDisplay(goal, unit)) : null
    const slot = FIGURE_LABELS[key]
    const m = markers[key]
    const edgeX = slot.side === 'left' ? CHIP_PAD + CHIP_W : FIGURE_W - CHIP_PAD - CHIP_W
    return { key, latest, status, size, name, diff, slot, m, edgeX }
  })

  return (
    <div className="figure-card">
      <div className="figure-stage">
        <img
          className="figure-photo"
          src={figureImage(sex)}
          alt={sex === 'female' ? 'Female body figure' : 'Male body figure'}
          width={FIGURE_W}
          height={FIGURE_H}
          decoding="async"
        />
        <svg className="figure-overlay" viewBox={`0 0 ${FIGURE_W} ${FIGURE_H}`} aria-hidden="true" focusable="false">
          {parts.map((p) => (
            <g key={p.key} className="figure-mark" data-status={p.status} data-part={p.key}>
              <line className="figure-leader" x1={p.edgeX} y1={p.slot.y} x2={p.m.x} y2={p.m.y} />
              <circle className="figure-halo" cx={p.m.x} cy={p.m.y} r={16} />
              <circle className="figure-dot" cx={p.m.x} cy={p.m.y} r={7} />
            </g>
          ))}
        </svg>
        {parts.map((p) => (
          <button
            key={p.key}
            type="button"
            className="body-chip"
            data-status={p.status}
            data-side={p.slot.side}
            aria-label={p.name}
            onClick={() => onSelect(p.key)}
            style={{
              top: `${(p.slot.y / FIGURE_H) * 100}%`,
              [p.slot.side]: `${(CHIP_PAD / FIGURE_W) * 100}%`,
              width: `${(CHIP_W / FIGURE_W) * 100}%`,
            }}
          >
            <span className="chip-name">{label(p.key)}</span>
            <span className="chip-size">
              {p.latest === null ? '--' : `${p.size} ${unit}`}
              {p.diff !== null && <span className="chip-diff">{p.diff}</span>}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
