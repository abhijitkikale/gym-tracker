import { BODY_PARTS, goalStatus, type BodyPart, type GoalStatus } from '../lib/bodyParts'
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

// Left column = the person's right side (plus neck, shoulders, chest); right column = left side (plus waist, belly, hip).
const LEFT: BodyPart[] = ['neck', 'shoulders', 'chest', 'arm_R', 'forearm_R', 'thigh_R', 'calf_R']
const RIGHT: BodyPart[] = ['waist', 'belly', 'hip', 'arm_L', 'forearm_L', 'thigh_L', 'calf_L']

const label = (k: BodyPart) => BODY_PARTS.find((p) => p.key === k)!.label

export function formatDiff(diff: number): string {
  const r = Math.round((diff + Number.EPSILON) * 10) / 10
  return r > 0 ? `+${r}` : String(r)
}

function Figure({ sex }: { sex: 'male' | 'female' }) {
  const female = sex === 'female'
  const sh = female ? 30 : 24 // half-width of shoulders offset from centre line (50)
  const waist = female ? 36 : 34
  const hip = female ? 28 : 33
  const body = `M ${50 - sh} 48 Q 50 40 ${50 + sh} 48 L ${50 + waist - 6} 95 Q ${50 + waist - 4} 110 ${50 + (female ? 30 : 31) - 3} 118 L ${50 + hip - 10} 118 L ${50 - hip + 10} 118 L ${50 - (female ? 30 : 31) + 3} 118 Q ${50 - waist + 4} 110 ${50 - waist + 6} 95 Z`
  return (
    <svg
      viewBox="0 0 100 230"
      role="img"
      aria-label={female ? 'Female body figure' : 'Male body figure'}
      className="body-svg"
      fill="#1b1b24"
      stroke="#3a3a4a"
    >
      <circle cx="50" cy="22" r="13" />
      <rect x="45" y="34" width="10" height="10" rx="3" />
      <path d={body} />
      <rect x={50 - sh - 10} y="48" width="11" height="40" rx="5" />
      <rect x={50 + sh - 1} y="48" width="11" height="40" rx="5" />
      <rect x={50 - sh - 11} y="90" width="10" height="38" rx="5" />
      <rect x={50 + sh + 1} y="90" width="10" height="38" rx="5" />
      <rect x={50 - hip + 2} y="118" width="16" height="62" rx="7" />
      <rect x={50 + hip - 18} y="118" width="16" height="62" rx="7" />
      <rect x={50 - hip + 4} y="182" width="12" height="42" rx="6" />
      <rect x={50 + hip - 16} y="182" width="12" height="42" rx="6" />
    </svg>
  )
}

export default function BodyFigure({ sex, unit, toleranceCm, items, onSelect }: Props) {
  const byKey = new Map(items.map((i) => [i.key, i]))

  const chip = (key: BodyPart) => {
    const it = byKey.get(key)
    const latest = it?.latestCm ?? null
    const goal = it?.goalCm ?? null
    const status: GoalStatus = goalStatus(latest, goal, toleranceCm)
    const size = latest === null ? '--' : `${cmToDisplay(latest, unit)}`
    const name = latest === null ? `${label(key)} --` : `${label(key)} ${size} ${unit}`
    const diff =
      latest !== null && goal !== null ? formatDiff(cmToDisplay(latest, unit) - cmToDisplay(goal, unit)) : null
    return (
      <button
        key={key}
        type="button"
        className="body-chip"
        data-status={status}
        aria-label={name}
        onClick={() => onSelect(key)}
      >
        <span className="chip-name">{label(key)}</span>
        <span className="chip-size">{latest === null ? '--' : `${size} ${unit}`}</span>
        {diff !== null && <span className="chip-diff">{diff}</span>}
      </button>
    )
  }

  return (
    <div className="body-figure">
      <div className="body-col">{LEFT.map(chip)}</div>
      <Figure sex={sex} />
      <div className="body-col">{RIGHT.map(chip)}</div>
    </div>
  )
}
