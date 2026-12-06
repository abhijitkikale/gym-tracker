import { useState } from 'react'
import { GUIDE_ORDER, HELP } from '../data/help'
import RoutineGuideScreen from './RoutineGuideScreen'

/** The complete guide: every page explained. */
export default function GuideScreen({ onBack }: { onBack: () => void }) {
  const [routineHelp, setRoutineHelp] = useState(false)
  if (routineHelp) return <RoutineGuideScreen onBack={() => setRoutineHelp(false)} />
  return (
    <section className="gym guide-screen">
      <button type="button" onClick={onBack}>
        Back
      </button>
      <h1>User guide</h1>
      <button type="button" onClick={() => setRoutineHelp(true)}>
        How to create a routine
      </button>
      {GUIDE_ORDER.map((id) => (
        <details key={id} className="card">
          <summary>{HELP[id].title}</summary>
          <ul>
            {HELP[id].steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  )
}
