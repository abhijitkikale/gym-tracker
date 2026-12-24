const art = import.meta.glob('../assets/medals/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

/** Medal art from GymMane by InlitX (GPL-3.0, see NOTICE.md). Locked medals use the grey version. */
export default function Medal({ id, locked, size = 72 }: { id: string; locked?: boolean; size?: number }) {
  return <img className={`medal${locked ? ' locked' : ''}`} src={art[`../assets/medals/${id}${locked ? '_off' : ''}.webp`]} width={size} height={size} alt="" draggable={false} />
}
