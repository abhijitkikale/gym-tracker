import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { requestPersistentStorage } from './persist'
import './theme.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App splash />
  </StrictMode>,
)

void requestPersistentStorage()

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    registerSW({ immediate: true })
  } catch {
    // offline support is optional; the app still works without it
  }
}
