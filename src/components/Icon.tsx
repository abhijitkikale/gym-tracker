/** Inline stroke icons (24x24 grid). Decorative: always hidden from assistive tech. */
export type IconName =
  | 'flame'
  | 'drop'
  | 'moon'
  | 'steps'
  | 'smile'
  | 'dumbbell'
  | 'utensils'
  | 'heart'
  | 'calendar'
  | 'home'
  | 'more'
  | 'bolt'
  | 'run'
  | 'chevron'
  | 'chart'
  | 'scale'

const PATHS: Record<IconName, string> = {
  flame: 'M12 22c4 0 7-2.8 7-7 0-3-1.8-5-3.2-6.6-.6 1.4-1.5 2-2.3 2 .5-3-.8-6.4-3.5-8.4C9.8 6.2 5 9.8 5 15c0 4.2 3 7 7 7z',
  drop: 'M12 3s6 6.2 6 10.5A6 6 0 0 1 6 13.5C6 9.2 12 3 12 3z',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  steps: 'M8 3c2 0 3 1.5 3 3.5S10 10 8 10 5 8.5 5 6.5 6 3 8 3zM6 13h4v2.5a2 2 0 0 1-4 0zM16 9c2 0 3 1.5 3 3.5S18 16 16 16s-3-1.5-3-3.5S14 9 16 9zM14 19h4v1.5a2 2 0 0 1-4 0z',
  smile: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 14s1.5 2.5 4 2.5S16 14 16 14M9 9.5h.01M15 9.5h.01',
  dumbbell: 'M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11',
  utensils: 'M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 21V3c-2.5 1.5-3.5 4-3.5 8H17',
  heart: 'M12 21s-8-5.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.5-8 11-8 11z',
  calendar: 'M7 2v3M17 2v3M3 8h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  home: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  run: 'M13 4.5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0zM4 22l4-7 3 2 2-6-3-2-3 3M13 11l3 4 4 1',
  chevron: 'M9 6l6 6-6 6',
  chart: 'M4 20V11M10 20V4M16 20v-7M21 20H3',
  scale: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 10a4 4 0 0 1 8 0M12 10l2-2',
}

export default function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
