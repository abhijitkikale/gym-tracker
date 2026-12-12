import { useId, type ReactNode } from 'react'

interface Props {
  value: number
  goal?: number
  label: string
  unit: string
  /** Visual only: arc colours. Defaults to the red-to-blue sweep. */
  tone?: 'mix' | 'red' | 'blue'
  /** Visual only: rendered pixel size of the ring. */
  size?: number
  /** Visual only: small line under the number inside the ring. */
  sub?: string
  /** Visual only: icon shown beside the label. */
  icon?: ReactNode
  /** Visual only: label without the unit. */
  compact?: boolean
  /** Visual only: skip the "of N" line under a compact ring. */
  hideGoal?: boolean
}

const R = 40
const C = 2 * Math.PI * R
const TONES = {
  mix: ['#ff3d45', '#2f6bff'],
  red: ['#e5242b', '#ff8a8f'],
  blue: ['#2f6bff', '#7fa6ff'],
} as const

export default function Ring({ value, goal, label, unit, tone = 'mix', size = 112, sub, icon, compact, hideGoal }: Props) {
  const gradId = `ring-grad-${useId().replace(/:/g, '')}`
  const hasGoal = goal !== undefined && goal > 0
  const fraction = hasGoal ? Math.min(Math.max(value / goal, 0), 1) : 0
  const name = hasGoal ? `${label}: ${value} of ${goal} ${unit}` : `${label}: ${value} ${unit}`
  const [from, to] = TONES[tone]
  const big = size >= 150
  return (
    <div className={`ring ring-${tone}${big ? ' ring-lg' : ''}${compact ? ' ring-compact' : ''}`}>
      <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={name}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
        </defs>
        <circle className="ring-track" cx="50" cy="50" r={R} fill="none" stroke="#23232c" strokeWidth={big ? 8 : 10} />
        <circle
          className="ring-arc"
          data-testid="ring-arc"
          data-fraction={fraction}
          cx="50"
          cy="50"
          r={R}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={big ? 8 : 10}
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - fraction)}
          transform="rotate(-90 50 50)"
        />
        <text
          className="ring-value"
          x="50"
          y={sub ? 43 : 50}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={big ? 24 : 21}
          fontWeight="800"
          fill="currentColor"
          aria-hidden="true"
        >
          {value}
        </text>
        {sub && (
          <text className="ring-sub" x="50" y="62" textAnchor="middle" fontSize="7.5" fontWeight="600" aria-hidden="true">
            {sub}
          </text>
        )}
      </svg>
      <div className="ring-label" aria-hidden="true">
        {icon}
        {compact ? label : `${label} (${unit})`}
      </div>
      {compact && hasGoal && !hideGoal && (
        <div className="ring-detail" aria-hidden="true">
          {`of ${goal}`}
        </div>
      )}
    </div>
  )
}
