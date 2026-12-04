export interface ChartPoint {
  date: string
  value: number
}

const W = 300
const H = 100
const PAD = 8
const LABEL_H = 16

interface Props {
  points: ChartPoint[]
  /** Accessible name; defaults to "Trend chart". */
  label?: string
  /** Optional dashed goal line (included in the value range). */
  goal?: number
  /** Show the first and last date under the line. */
  showDates?: boolean
}

const fmt = (v: number): string => String(Math.round(v * 10) / 10)

/** Plain SVG line chart: red line, blue dot on the latest point. Points are in date order (oldest first). */
export default function LineChart({ points, label = 'Trend chart', goal, showDates }: Props) {
  const n = points.length
  const vals = points.map((p) => p.value)
  if (goal !== undefined && n) vals.push(goal)
  const min = n ? Math.min(...vals) : 0
  const max = n ? Math.max(...vals) : 0
  const span = max - min || 1
  const x = (i: number) => (n <= 1 ? W / 2 : PAD + (i * (W - 2 * PAD)) / (n - 1))
  const y = (v: number) => (max === min ? H / 2 : H - PAD - ((v - min) * (H - 2 * PAD)) / span)
  const coords = points.map((p, i) => `${x(i)},${y(p.value)}`)
  const dates = showDates && n > 0
  const h = dates ? H + LABEL_H : H
  return (
    <svg viewBox={`0 0 ${W} ${h}`} width="100%" role="img" aria-label={label} className={dates ? 'line-chart tall' : 'line-chart'}>
      {goal !== undefined && n > 0 && (
        <line data-testid="goal-line" x1={PAD} x2={W - PAD} y1={y(goal)} y2={y(goal)} stroke="var(--blue-hi)" strokeWidth="1" strokeDasharray="4 3" opacity="0.8" />
      )}
      {n > 1 && <polyline points={coords.join(' ')} fill="none" stroke="var(--red)" strokeWidth="2" />}
      {dates && n > 1 && n <= 40 && points.slice(0, -1).map((p, i) => <circle key={p.date} cx={x(i)} cy={y(p.value)} r="2.2" fill="var(--red-hi)" />)}
      {n > 0 && <circle cx={x(n - 1)} cy={y(points[n - 1].value)} r="4" fill="var(--blue)" />}
      {dates && (
        <g fill="var(--muted)" fontSize="9" aria-hidden="true">
          <text x={PAD} y={H + 10}>{points[0].date}</text>
          {n > 1 && <text x={W - PAD} y={H + 10} textAnchor="end">{points[n - 1].date}</text>}
          {n > 1 && max !== min && <text x={W / 2} y={H + 10} textAnchor="middle">{`${fmt(Math.min(...points.map((p) => p.value)))} to ${fmt(Math.max(...points.map((p) => p.value)))}`}</text>}
        </g>
      )}
    </svg>
  )
}
