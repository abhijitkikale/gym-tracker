export const GUIDE_SEEN_KEY = 'gym.guideSeen'
export const guideSeen = (): boolean => {
  try {
    return localStorage.getItem(GUIDE_SEEN_KEY) === '1'
  } catch {
    return true
  }
}
export const markGuideSeen = (): void => {
  try {
    localStorage.setItem(GUIDE_SEEN_KEY, '1')
  } catch {
    /* storage unavailable: it will simply show again */
  }
}

/** First-launch pop-up with the essentials. The full guide is under More. */
export default function WelcomeGuide({ onClose, onOpenGuide }: { onClose: () => void; onOpenGuide: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label="Welcome guide" className="card dialog help-sheet">
      <h2>Welcome</h2>
      <ul>
        <li>The ? button at the top of every page explains that page.</li>
        <li>Today shows your streak and today's workout. Tap Start workout to begin.</li>
        <li>Gym mode (from Today or the Progress tab) logs sets, with voice, a rep counter and a plate calculator.</li>
        <li>Progress has your calendar and charts. More has Routines, the Exercise library, Profile and Settings.</li>
        <li>Everything stays on this phone. Back up from Settings now and then.</li>
      </ul>
      <button type="button" className="primary" onClick={onClose} autoFocus>
        Got it
      </button>{' '}
      <button type="button" onClick={onOpenGuide}>
        Open the full guide
      </button>
    </div>
  )
}
