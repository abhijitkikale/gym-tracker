import { useCallback, useEffect, useRef, useState } from 'react'

/** Off while testing so one test's typing never leaks into the next. */
let enabled = import.meta.env.MODE !== 'test'
export const setPersistEnabled = (on: boolean): void => {
  enabled = on
}

const PREFIX = 'gym.draft.'

export function readDraft<T>(key: string): T | undefined {
  if (!enabled) return undefined
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw === null ? undefined : (JSON.parse(raw) as T)
  } catch {
    return undefined
  }
}

export function clearDraft(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key)
  } catch {
    /* ignore */
  }
}

/** State that is written to this phone on every change, so a locked screen or a reload loses nothing.
 *  When the key changes (another routine or day) the value for the new key is loaded instead. */
export function usePersisted<T>(key: string | null, initial: T): [T, (v: T | ((p: T) => T)) => void, () => void] {
  const [state, setState] = useState<{ k: string | null; v: T }>(() => ({ k: key, v: key ? (readDraft<T>(key) ?? initial) : initial }))
  let current = state
  if (state.k !== key) {
    current = { k: key, v: key ? (readDraft<T>(key) ?? initial) : initial }
    setState(current)
  }
  useEffect(() => {
    if (!enabled || !current.k || current.k !== key) return
    try {
      localStorage.setItem(PREFIX + current.k, JSON.stringify(current.v))
    } catch {
      /* storage full or blocked: keep working in memory */
    }
  }, [key, current])
  const keyRef = useRef(key)
  keyRef.current = key
  const set = useCallback((v: T | ((p: T) => T)) => setState((st) => ({ k: st.k, v: typeof v === 'function' ? (v as (p: T) => T)(st.v) : v })), [])
  const clear = useCallback(() => {
    if (keyRef.current) clearDraft(keyRef.current)
  }, [])
  return [current.v, set, clear]
}
