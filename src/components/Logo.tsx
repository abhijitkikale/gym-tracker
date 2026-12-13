import logoUrl from '../assets/brand/fitvyn-logo.jpg'

/** FITVYN app logo, shown exactly as supplied. */
export default function Logo({ size = 40 }: { size?: number }) {
  return <img className="art-logo" src={logoUrl} width={size} height={size} alt="FITVYN logo" draggable={false} />
}
