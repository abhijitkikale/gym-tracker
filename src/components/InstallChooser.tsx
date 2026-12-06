import { useState } from 'react'
import { currentInstallKind, promptInstall, useHasInstallPrompt } from '../lib/install'

export const INSTALL_ASKED_KEY = 'gym.installAsked'
export const installAsked = (): boolean => {
  try {
    return localStorage.getItem(INSTALL_ASKED_KEY) === '1'
  } catch {
    return true
  }
}
export const markInstallAsked = (): void => {
  try {
    localStorage.setItem(INSTALL_ASKED_KEY, '1')
  } catch {
    /* it will simply be asked again */
  }
}

type Phone = 'android' | 'iphone' | 'other'

/** Best guess from the browser; null when it cannot tell. */
export function guessPhone(ua: string, touchPoints = 0): Phone | null {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return 'iphone'
  if (/Android/.test(ua)) return 'android'
  return null
}

const ShareIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ verticalAlign: '-3px' }}>
    <path d="M12 15V3M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
  </svg>
)

/** Shown once on first open: put the app on the home screen, or carry on in the browser. */
export default function InstallChooser({ onClose }: { onClose: () => void }) {
  const hasPrompt = useHasInstallPrompt()
  const [phone, setPhone] = useState<Phone | null>(() => guessPhone(navigator.userAgent, navigator.maxTouchPoints ?? 0))
  const [guessed] = useState(phone !== null)
  const [steps, setSteps] = useState(false)
  const kind = currentInstallKind(hasPrompt)

  const done = () => {
    markInstallAsked()
    onClose()
  }
  const addNow = async () => {
    if (phone === 'android' && hasPrompt) {
      await promptInstall()
      return done()
    }
    setSteps(true)
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Add to home screen" className="card dialog help-sheet">
      <h2>Keep this app on your phone</h2>
      {phone === null && (
        <>
          <p>Which phone do you use? We will show the right steps.</p>
          <div className="chip-row">
            <button type="button" onClick={() => setPhone('android')}>Android</button>
            <button type="button" onClick={() => setPhone('iphone')}>iPhone</button>
            <button type="button" onClick={() => setPhone('other')}>Computer or other</button>
          </div>
        </>
      )}
      {phone !== null && !steps && (
        <>
          <p>
            {phone === 'other'
              ? 'You can use the app right here in your browser. On a phone, open this link there to add it to the home screen.'
              : 'Add it to your home screen to open it like a normal app, full screen and faster. It works offline and your data stays on this phone.'}
          </p>
          {phone !== 'other' && (
            <button type="button" className="primary" onClick={() => void addNow()}>
              Add to home screen
            </button>
          )}{' '}
          <button type="button" onClick={done}>
            Continue in the browser
          </button>
          {guessed && (
            <p className="muted hint">
              Not on {phone === 'android' ? 'Android' : phone === 'iphone' ? 'an iPhone' : 'this'}?{' '}
              <button type="button" className="link-btn" onClick={() => setPhone(null)}>
                Change
              </button>
            </p>
          )}
        </>
      )}
      {phone !== null && steps && (
        <>
          {phone === 'iphone' && (
            <>
              {kind === 'ios-other' && <p className="error">Open this link in Safari first. Other browsers on iPhone cannot add it reliably.</p>}
              <ol>
                <li>Tap the Share button at the bottom of Safari (a square with an arrow) <ShareIcon />. If you do not see it, tap the three dots first.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> at the top right.</li>
                <li>Open the app from your home screen from now on.</li>
              </ol>
            </>
          )}
          {phone === 'android' && (
            <ol>
              <li>In Chrome, tap the three dots at the top right.</li>
              <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
              <li>Tap <strong>Install</strong> (or <strong>Add</strong>).</li>
              <li>Open the app from your home screen from now on.</li>
            </ol>
          )}
          <button type="button" className="primary" onClick={done}>
            Done, continue
          </button>{' '}
          <button type="button" onClick={() => setSteps(false)}>
            Back
          </button>
        </>
      )}
    </div>
  )
}
