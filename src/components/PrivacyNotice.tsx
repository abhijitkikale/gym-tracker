/** Bump when the notice wording changes in a way people should accept again. */
export const PRIVACY_VERSION = 1
export const PRIVACY_KEY = 'privacyAcceptedV1'

export function privacyAccepted(): boolean {
  try {
    return Number(localStorage.getItem(PRIVACY_KEY)) >= PRIVACY_VERSION
  } catch {
    return false
  }
}

function recordAcceptance(): void {
  try {
    localStorage.setItem(PRIVACY_KEY, String(PRIVACY_VERSION))
  } catch {
    /* storage unavailable: the notice shows again next launch */
  }
}

/** The approved privacy text; shared by About and the first-launch screen so the wording stays identical. */
export default function PrivacyNotice() {
  return (
    <>
    <h2>Your data stays on your phone</h2>
    <p>
      This app lives on your phone. It cannot see your information. Everything you save here (workouts, body sizes,
      health readings, food and daily habits) is stored only on this phone. It is not shared, and nobody knows it,
      including the person who made the app. There are no accounts, no tracking and no ads.
    </p>
    <h2>Good to know</h2>
    <ul>
      <li>
        <strong>Voice entry:</strong> it uses your phone's own speech service (Google on Android, Apple on iPhone).
        That service may receive your voice recording. Typing never leaves your phone.
      </li>
      <li>
        <strong>Location:</strong> if you use the walk tracker, it uses your phone's location only while you track.
        The route is kept only on this phone.
      </li>
      <li>
        <strong>Map:</strong> the walk tracker can show a map. The map pictures come from OpenStreetMap, which can tell
        roughly where you are while you walk. Untick the map option before you start to avoid this.
      </li>
      <li>
        <strong>Photos:</strong> the app never stores your photos. It only keeps the file name and date you note; the
        photo stays in your phone's gallery.
      </li>
      <li>
        <strong>Website:</strong> the app's files come from a website. The website can see that your phone downloaded
        the app, but it never sees what you save.
      </li>
      <li>
        <strong>Backups:</strong> a backup is a file you create and keep. Anyone who has the file can read it.
      </li>
      <li>
        <strong>Deleting data:</strong> clearing your browser data or uninstalling the app deletes your readings. Back
        up from Settings now and then.
      </li>
    </ul>
    </>
  )
}

/** Full-screen first-launch notice. Needs "I understand" to enter the app. */
export function PrivacyScreen({ onAccept }: { onAccept: () => void }) {
  return (
    <div className="privacy-gate" role="dialog" aria-modal="true" aria-label="Your data stays on your phone">
      <div className="privacy-gate-body gym about">
        <PrivacyNotice />
        <p className="muted">By continuing you agree to how this app works as described above.</p>
        <button
          type="button"
          className="primary"
          onClick={() => {
            recordAcceptance()
            onAccept()
          }}
        >
          I understand
        </button>
      </div>
    </div>
  )
}
