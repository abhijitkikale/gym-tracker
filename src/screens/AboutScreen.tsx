import type { ReactNode } from 'react'
import PrivacyNotice from '../components/PrivacyNotice'

export default function AboutScreen({ onBack, extra }: { onBack: () => void; extra?: ReactNode }) {
  return (
    <section className="gym about">
      <button type="button" onClick={onBack}>
        Back
      </button>
      <h1>Gym Tracker</h1>
      <p className="muted">Version {__APP_VERSION__}</p>
      <PrivacyNotice />
      {extra}
    </section>
  )
}
