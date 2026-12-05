import { useSyncExternalStore } from 'react'

type Register = (opts: {
  immediate?: boolean
  onNeedRefresh?: () => void
  onRegisteredSW?: (url: string, reg: ServiceWorkerRegistration | undefined) => void
}) => (reload?: boolean) => Promise<void>

const HOUR_MS = 60 * 60 * 1000
const listeners = new Set<() => void>()
let needRefresh = false
let updateSW: ((reload?: boolean) => Promise<void>) | undefined

const emit = () => listeners.forEach((l) => l())

export function useUpdateAvailable(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => needRefresh,
  )
}

/** Activates the waiting worker and reloads the page. */
export function applyUpdate(): void {
  void updateSW?.(true)
}

/**
 * Registers the service worker in prompt mode: a waiting worker sets the update flag instead of
 * taking over. Also checks for a new worker when the app returns to the foreground and hourly.
 * Returns a cleanup function. A no-op outside browsers without service workers.
 */
export function initUpdater(register: Register): () => void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return () => {}
  let reg: ServiceWorkerRegistration | undefined
  const check = () => {
    try {
      void reg?.update()?.catch?.(() => {})
    } catch {
      // offline or not registered yet: try again later
    }
  }
  updateSW = register({
    immediate: true,
    onNeedRefresh: () => {
      needRefresh = true
      emit()
    },
    onRegisteredSW: (_url, r) => {
      reg = r
    },
  })
  const onVisible = () => {
    if (document.visibilityState === 'visible') check()
  }
  document.addEventListener('visibilitychange', onVisible)
  const timer = setInterval(check, HOUR_MS)
  return () => {
    document.removeEventListener('visibilitychange', onVisible)
    clearInterval(timer)
  }
}

/** Test helper: clears module state. */
export function resetUpdaterForTests(): void {
  needRefresh = false
  updateSW = undefined
  emit()
}
