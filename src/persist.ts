/** Ask the browser to keep our data from being evicted. Never throws. */
export async function requestPersistentStorage(
  storage: StorageManager | undefined = typeof navigator !== 'undefined' ? navigator.storage : undefined,
): Promise<void> {
  try {
    await storage?.persist?.()
  } catch {
    // unsupported or denied: ignore
  }
}
