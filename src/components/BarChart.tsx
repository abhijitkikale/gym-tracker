import type { ChartPoint } from './LineChart'

const W = 300
const H = 100
const LABEL_H = 14
const PAD = 6

interface Props {
  /** One bar per point, oldest first. Missing days use value 0. */
  points: ChartPoint[]
  label: string
  /** Optional dashed goal line. */
  goal?: number
}

/** Plain SVG bar chart with an optional goal line and first/last date labels. */
export default function BarChart({ points, label, goal }: Props) {
  const n = points.length
  const max = Math.max(1, goal ?? 0, ...points.map((p) => p.value))
  const slot = n ? (W - 2 * PAD) / n : 0
  const bw = Math.max(1.5, slot * 0.68)
  const y = (v: number) => H - ((v / max) * (H - PAD))
  return (
    <svg viewBox={`0 0 ${W} ${H + LABEL_H}`} width="100%" role="img" aria-label={label} className="line-chart tall bar-chart">
      {points.map((p, i) =>
        p.value > 0 ? (
          <rect
            key={p.date}
            data-testid="bar"
            x={PAD + i * slot + (slot - bw) / 2}
            y={y(p.value)}
            width={bw}
            height={H - y(p.value)}
            rx={Math.min(3, bw / 2)}
            fill="var(--blue)"
          />
        ) : null,
      )}
      {goal !== undefined && goal > 0 && (
        <line data-testid="goal-line" x1={PAD} x2={W - PAD} y1={y(goal)} y2={y(goal)} stroke="var(--red-hi)" strokeWidth="1.2" strokeDasharray="4 3" />
      )}
      {n > 0 && (
        <g fill="var(--muted)" fontSize="9" aria-hidden="true">
          <text x={PAD} y={H + 11}>{points[0].date}</text>
          {n > 1 && <text x={W - PAD} y={H + 11} textAnchor="end">{points[n - 1].date}</text>}
        </g>
      )}
    </svg>
  )
}
