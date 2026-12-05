import { useSyncExternalStore } from 'react'

export type InstallKind = 'installed' | 'prompt' | 'ios-safari' | 'ios-other' | 'none'

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
}

const DISMISS_KEY = 'gym.installCardDismissed'
let deferred: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

/** Call once at startup: keeps the Android install prompt so a button can trigger it later. */
export function captureInstallPrompt(): void {
  if (typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as BeforeInstallPromptEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    emit()
  })
}

export function useHasInstallPrompt(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => deferred !== null,
  )
}

export async function promptInstall(): Promise<void> {
  const e = deferred
  if (!e) return
  deferred = null
  emit()
  try {
    await e.prompt()
  } catch {
    // the user closed it or the browser refused
  }
}

export function detectInstallKind(env: { ua: string; touchPoints: number; standalone: boolean; hasPrompt: boolean }): InstallKind {
  if (env.standalone) return 'installed'
  const ios = /iPhone|iPad|iPod/.test(env.ua) || (/Macintosh/.test(env.ua) && env.touchPoints > 1)
  if (ios) return /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|YaBrowser/.test(env.ua) ? 'ios-other' : 'ios-safari'
  return env.hasPrompt ? 'prompt' : 'none'
}

export function currentInstallKind(hasPrompt: boolean): InstallKind {
  const standalone =
    (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  return detectInstallKind({ ua: navigator.userAgent, touchPoints: navigator.maxTouchPoints ?? 0, standalone, hasPrompt })
}

export const isInstallCardDismissed = (): boolean => {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

export const dismissInstallCard = (): void => {
  try {
    localStorage.setItem(DISMISS_KEY, '1')
  } catch {
    // remembering is best effort
  }
}
