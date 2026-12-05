import { vi } from 'vitest'
import { alertPaused, alertResumed, silentWav } from './walkAlerts'
import { speak } from '../voice/speech'

vi.mock('../voice/speech', () => ({ speak: vi.fn() }))

test('paused and resumed alerts speak the right words and never throw', () => {
  vi.mocked(speak).mockImplementation(() => {
    throw new Error('no speech')
  })
  expect(() => alertPaused()).not.toThrow()
  expect(speak).toHaveBeenCalledWith('Walk paused. Screen locked.', undefined, undefined)
  vi.mocked(speak).mockReset()
  const vib = vi.fn()
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vib })
  alertResumed(5 * 60000)
  expect(speak).toHaveBeenCalledWith('Walk resumed. Screen was off for 5 minutes.', undefined, undefined)
  expect(vib).toHaveBeenCalled()
})

test('silent wav is a valid 8-bit PCM header followed by silence', () => {
  const b = silentWav()
  expect(String.fromCharCode(...b.slice(0, 4))).toBe('RIFF')
  expect(String.fromCharCode(...b.slice(8, 12))).toBe('WAVE')
  expect(b.length).toBe(8044)
  expect(new Set(b.slice(44))).toEqual(new Set([128]))
})
