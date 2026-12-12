/** App logo mark: dumbbell on a dark rounded tile with a red-to-blue edge. Decorative. */
export default function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg className="art-logo" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="15" fill="#0a0a0d" />
      <rect x="1.5" y="1.5" width="61" height="61" rx="13.5" fill="none" stroke="var(--red)" strokeWidth="2" opacity="0.8" />
      <g transform="translate(32 32) scale(1.3) translate(-32 -32)">
        <rect x="21" y="30" width="22" height="4" rx="2" fill="#c9c9d4" />
        <rect x="15" y="20" width="7" height="24" rx="2.5" fill="var(--red)" />
        <rect x="42" y="20" width="7" height="24" rx="2.5" fill="var(--red)" />
        <rect x="9" y="25" width="6" height="14" rx="2.5" fill="var(--blue)" />
        <rect x="49" y="25" width="6" height="14" rx="2.5" fill="var(--blue)" />
      </g>
    </svg>
  )
}
