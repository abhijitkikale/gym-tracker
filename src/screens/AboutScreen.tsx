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
      <p className="muted">Exercise list and pictures: free-exercise-db (public domain), github.com/yuhonas/free-exercise-db.</p>
      <p className="muted">Exercise name ideas checked against StrengthLog and Total Gym public lists; body map idea inspired by MuscleWiki; body drawing from react-body-highlighter (MIT). Video links open YouTube search.</p>
      {extra}
    </section>
  )
}
