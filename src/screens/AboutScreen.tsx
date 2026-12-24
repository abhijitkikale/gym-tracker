import type { ReactNode } from 'react'
import PrivacyNotice from '../components/PrivacyNotice'

export default function AboutScreen({ onBack, extra }: { onBack: () => void; extra?: ReactNode }) {
  return (
    <section className="gym about">
      <button type="button" onClick={onBack}>
        Back
      </button>
      <h1>FITVYN</h1>
      <p className="muted">Version {__APP_VERSION__}</p>
      <PrivacyNotice />
      <p className="muted">Exercise list and pictures: free-exercise-db (public domain), github.com/yuhonas/free-exercise-db.</p>
      <p className="muted">Exercise name ideas checked against StrengthLog and Total Gym public lists; body map idea inspired by MuscleWiki; body drawing from react-body-highlighter (MIT). Video links open YouTube search.</p>
      <p className="muted">Based on GymMane by InlitX (medal art). FITVYN is free software under the <a href="https://www.gnu.org/licenses/gpl-3.0.html" target="_blank" rel="noopener noreferrer">GNU GPL version 3</a> and comes with no warranty.</p>
      <p className="muted">Exercise figures: <a href="https://github.com/bryllim/workout-guide" target="_blank" rel="noopener noreferrer">Workout Guide</a> by Bryl Lim, building on Everkinetic artwork, under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>. The files were taken in the plain path form used by GymMane; the shapes are unchanged.</p>
      {extra}
    </section>
  )
}
