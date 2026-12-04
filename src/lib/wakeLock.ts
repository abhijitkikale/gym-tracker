interface Sentinel {
  release(): Promise<void> | void
}

/** Best-effort screen wake lock. Never throws; resolves to a release function (no-op if unsupported). */
export async function keepAwake(): Promise<() => void> {
  let sentinel: Sentinel | undefined
  try {
    const wl = (globalThis.navigator as unknown as { wakeLock?: { request(t: 'screen'): Promise<Sentinel> } } | undefined)
      ?.wakeLock
    sentinel = await wl?.request('screen')
  } catch {
    sentinel = undefined
  }
  return () => {
    try {
      Promise.resolve(sentinel?.release()).catch(() => {})
    } catch {
      // ignore: best effort
    }
    sentinel = undefined
  }
}
