import { vi } from 'vitest'
import { keepAwake } from './wakeLock'

afterEach(() => {
  vi.unstubAllGlobals()
})

test('requests a screen lock and release releases it', async () => {
  const release = vi.fn(async () => {})
  const request = vi.fn(async () => ({ release }))
  vi.stubGlobal('navigator', { wakeLock: { request } })
  const rel = await keepAwake()
  expect(request).toHaveBeenCalledWith('screen')
  rel()
  expect(release).toHaveBeenCalledTimes(1)
})

test('resolves to a no-op when the API is missing', async () => {
  vi.stubGlobal('navigator', {})
  const rel = await keepAwake()
  expect(() => rel()).not.toThrow()
})

test('never throws when request rejects or release throws', async () => {
  vi.stubGlobal('navigator', { wakeLock: { request: vi.fn(async () => { throw new Error('denied') }) } })
  const rel = await keepAwake()
  expect(() => rel()).not.toThrow()
  vi.stubGlobal('navigator', {
    wakeLock: { request: vi.fn(async () => ({ release: () => { throw new Error('x') } })) },
  })
  const rel2 = await keepAwake()
  expect(() => rel2()).not.toThrow()
})
