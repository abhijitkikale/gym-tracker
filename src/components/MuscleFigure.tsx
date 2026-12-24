import { MUSCLE_VIEWS, bestView, muscleLabel, type FigureView } from '../lib/muscles'

type Shape =
  | { t: 'e'; cx: number; cy: number; rx: number; ry: number }
  | { t: 'r'; x: number; y: number; w: number; h: number }
  | { t: 'p'; pts: string }

/** Muscle regions in a 100 x 220 box. Each entry draws on every view listed in MUSCLE_VIEWS. */
export const REGIONS: Record<string, Shape[]> = {
  neck: [{ t: 'r', x: 45, y: 33, w: 10, h: 9 }],
  traps: [{ t: 'p', pts: '40,42 60,42 68,52 32,52' }],
  shoulders: [
    { t: 'e', cx: 29, cy: 53, rx: 7, ry: 7 },
    { t: 'e', cx: 71, cy: 53, rx: 7, ry: 7 },
  ],
  chest: [
    { t: 'e', cx: 41, cy: 63, rx: 9.5, ry: 7.5 },
    { t: 'e', cx: 59, cy: 63, rx: 9.5, ry: 7.5 },
  ],
  biceps: [
    { t: 'e', cx: 23, cy: 73, rx: 4.5, ry: 9 },
    { t: 'e', cx: 77, cy: 73, rx: 4.5, ry: 9 },
  ],
  triceps: [
    { t: 'e', cx: 23, cy: 73, rx: 4.5, ry: 9 },
    { t: 'e', cx: 77, cy: 73, rx: 4.5, ry: 9 },
  ],
  forearms: [
    { t: 'e', cx: 21, cy: 97, rx: 4, ry: 11 },
    { t: 'e', cx: 79, cy: 97, rx: 4, ry: 11 },
  ],
  abdominals: [{ t: 'r', x: 43, y: 73, w: 14, h: 28 }],
  lats: [
    { t: 'e', cx: 37, cy: 72, rx: 6.5, ry: 14 },
    { t: 'e', cx: 63, cy: 72, rx: 6.5, ry: 14 },
  ],
  'middle back': [{ t: 'e', cx: 50, cy: 66, rx: 7, ry: 8 }],
  'lower back': [{ t: 'e', cx: 50, cy: 92, rx: 9, ry: 7 }],
  glutes: [
    { t: 'e', cx: 42, cy: 112, rx: 8.5, ry: 8.5 },
    { t: 'e', cx: 58, cy: 112, rx: 8.5, ry: 8.5 },
  ],
  abductors: [
    { t: 'e', cx: 32, cy: 120, rx: 3.5, ry: 8 },
    { t: 'e', cx: 68, cy: 120, rx: 3.5, ry: 8 },
  ],
  quadriceps: [
    { t: 'e', cx: 40, cy: 143, rx: 8, ry: 21 },
    { t: 'e', cx: 60, cy: 143, rx: 8, ry: 21 },
  ],
  adductors: [
    { t: 'e', cx: 47, cy: 134, rx: 2.8, ry: 14 },
    { t: 'e', cx: 53, cy: 134, rx: 2.8, ry: 14 },
  ],
  hamstrings: [
    { t: 'e', cx: 40, cy: 146, rx: 8, ry: 19 },
    { t: 'e', cx: 60, cy: 146, rx: 8, ry: 19 },
  ],
  calves: [
    { t: 'e', cx: 39, cy: 190, rx: 5.5, ry: 14 },
    { t: 'e', cx: 61, cy: 190, rx: 5.5, ry: 14 },
  ],
}

export function draw(shape: Shape, props: Record<string, string>, key: string) {
  if (shape.t === 'e') return <ellipse key={key} cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} {...props} />
  if (shape.t === 'r') return <rect key={key} x={shape.x} y={shape.y} width={shape.w} height={shape.h} rx={4} {...props} />
  return <polygon key={key} points={shape.pts} {...props} />
}

function Figure({ view, primary, secondary, levels }: { view: FigureView; primary: string[]; secondary: string[]; levels?: Record<string, number> }) {
  const roleOf = (m: string): 'primary' | 'secondary' | null =>
    primary.includes(m) ? 'primary' : secondary.includes(m) ? 'secondary' : null
  const shown = Object.keys(REGIONS).filter((m) => (MUSCLE_VIEWS[m] ?? []).includes(view))
  const hit = shown.filter((m) => roleOf(m))
  return (
    <svg className="muscle-figure" viewBox="0 0 100 220" role="img" aria-label={`${view} view`}>
      <circle className="mf-body" cx="50" cy="21" r="10" />
      <rect className="mf-body" x="36" y="40" width="28" height="68" rx="10" />
      <rect className="mf-body" x="17" y="46" width="12" height="66" rx="6" />
      <rect className="mf-body" x="71" y="46" width="12" height="66" rx="6" />
      <rect className="mf-body" x="32" y="104" width="16" height="106" rx="8" />
      <rect className="mf-body" x="52" y="104" width="16" height="106" rx="8" />
      {shown
        .filter((m) => !roleOf(m))
        .flatMap((m) => REGIONS[m].map((s, i) => draw(s, { className: 'mf-idle' }, `${m}-${i}`)))}
      {hit.flatMap((m) =>
        REGIONS[m].map((s, i) =>
          draw(s, { className: levels?.[m] ? `mf-lv${levels[m]}` : roleOf(m) === 'primary' ? 'mf-primary' : 'mf-secondary', 'data-muscle': m, 'data-role': roleOf(m)! }, `${m}-${i}`),
        ),
      )}
    </svg>
  )
}

/** Our own muscle map. Red marks primary muscles, a softer red marks secondary ones. */
export default function MuscleFigure({
  primary,
  secondary,
  view,
  levels,
}: {
  primary: string[]
  secondary: string[]
  view?: FigureView | 'both'
  /** 1 (a little) to 4 (the most trained): colours each muscle by how much it was trained. */
  levels?: Record<string, number>
}) {
  const v = view ?? bestView([...primary, ...secondary])
  const names = [...primary, ...secondary].map(muscleLabel).join(', ')
  return (
    <div className="muscle-figure-wrap" aria-label={names ? `Muscles worked: ${names}` : 'Muscle map'}>
      {(v === 'front' || v === 'both') && <Figure view="front" primary={primary} secondary={secondary} levels={levels} />}
      {(v === 'back' || v === 'both') && <Figure view="back" primary={primary} secondary={secondary} levels={levels} />}
    </div>
  )
}
