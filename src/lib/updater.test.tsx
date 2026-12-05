import { act, renderHook } from '@testing-library/react'
import { vi } from 'vitest'
import { applyUpdate, initUpdater, resetUpdaterForTests, useUpdateAvailable } from './updater'

afterEach(() => {
  resetUpdaterForTests()
  vi.useRealTimers()
})

function setup() {
  const update = vi.fn().mockResolvedValue(undefined)
  const updateSW = vi.fn().mockResolvedValue(undefined)
  let opts: Parameters<Parameters<typeof initUpdater>[0]>[0] = {}
  const register = vi.fn((o: typeof opts) => {
    opts = o
    return updateSW
  })
  const stop = initUpdater(register)
  opts.onRegisteredSW?.('sw.js', { update } as unknown as ServiceWorkerRegistration)
  return { update, updateSW, opts, register, stop }
}

beforeEach(() => {
  Object.defineProperty(navigator, 'serviceWorker', { value: {}, configurable: true })
})

test('a waiting worker raises the flag and update now reloads via the worker', () => {
  const { opts, updateSW, stop } = setup()
  const { result } = renderHook(() => useUpdateAvailable())
  expect(result.current).toBe(false)
  act(() => opts.onNeedRefresh?.())
  expect(result.current).toBe(true)
  applyUpdate()
  expect(updateSW).toHaveBeenCalledWith(true)
  stop()
})

test('checks for updates on return to foreground and every 60 minutes', () => {
  vi.useFakeTimers()
  const { update, stop } = setup()
  document.dispatchEvent(new Event('visibilitychange'))
  expect(update).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(60 * 60 * 1000)
  expect(update).toHaveBeenCalledTimes(2)
  stop()
  vi.advanceTimersByTime(60 * 60 * 1000)
  expect(update).toHaveBeenCalledTimes(2)
})

test('does nothing without service worker support', () => {
  // @ts-expect-error remove the stub
  delete navigator.serviceWorker
  const register = vi.fn()
  initUpdater(register)
  expect(register).not.toHaveBeenCalled()
})
