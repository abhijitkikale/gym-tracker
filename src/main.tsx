import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { captureInstallPrompt } from './lib/install'
import { initUpdater } from './lib/updater'
import { requestPersistentStorage } from './persist'
import './theme.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App splash privacy wizard />
  </StrictMode>,
)

void requestPersistentStorage()
captureInstallPrompt()

try {
  initUpdater(registerSW)
} catch {
  // offline support is optional; the app still works without it
}
