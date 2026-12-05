import { useState } from 'react'
import {
  currentInstallKind,
  dismissInstallCard,
  isInstallCardDismissed,
  promptInstall,
  useHasInstallPrompt,
} from '../lib/install'

const ShareIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ verticalAlign: '-3px' }}>
    <path d="M12 15V3M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
  </svg>
)

/** Install help on Today (dismissible once). `force` shows it regardless, for About. */
export default function InstallCard({ force = false }: { force?: boolean }) {
  const hasPrompt = useHasInstallPrompt()
  const [hidden, setHidden] = useState(() => !force && isInstallCardDismissed())
  const kind = currentInstallKind(hasPrompt)
  if (hidden) return null
  if (!force && (kind === 'installed' || kind === 'none')) return null
  const close = () => {
    dismissInstallCard()
    setHidden(true)
  }
  return (
    <section className="card install-card" aria-label="Install guidance">
      {kind === 'prompt' && (
        <>
          <button type="button" className="primary" onClick={() => void promptInstall()}>
            Install app
          </button>
        </>
      )}
      {kind === 'ios-safari' && (
        <>
          <h2>Install on iPhone</h2>
          <ol>
            <li>
              Tap the Share button (square with an arrow) <ShareIcon />
            </li>
            <li>Choose Add to Home Screen</li>
            <li>Tap Add</li>
          </ol>
          <p className="muted">This works only in Safari.</p>
        </>
      )}
      {kind === 'ios-other' && <p>Open this page in Safari to install.</p>}
      {force && kind === 'installed' && <p className="muted">The app is already installed.</p>}
      {force && kind === 'none' && <p className="muted">Install steps are not needed on this device.</p>}
      {!force && (
        <button type="button" onClick={close}>
          Dismiss
        </button>
      )}
    </section>
  )
}
