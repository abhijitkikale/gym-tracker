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

import { kmMessage, kmReached } from './walkAlerts'

test('kilometre milestones are announced once each', () => {
  expect(kmReached(0, 0.99)).toBe(0)
  expect(kmReached(0.9, 1.0)).toBe(1)
  expect(kmReached(1, 1.5)).toBe(0)
  expect(kmReached(1.9, 2.1)).toBe(2)
  expect(kmReached(2, 1.9)).toBe(0)
})

test('the kilometre message gives distance and time', () => {
  expect(kmMessage(1, 12 * 60000)).toBe('1 kilometre done. 12 minutes so far.')
  expect(kmMessage(5, 75 * 60000)).toBe('5 kilometres done. 1 hour 15 minutes so far.')
})
