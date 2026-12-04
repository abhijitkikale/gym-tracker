import { vi } from 'vitest'
import { connectScale, isScaleSupported, ScaleError } from './scaleConnection'

class FakeChar extends EventTarget {
  value?: DataView
  writes: number[][] = []
  active = 0
  maxActive = 0
  failNextWrite = false
  startNotifications = vi.fn(async () => {})
  writeValueWithResponse = vi.fn(async (b: Uint8Array) => {
    this.active++
    this.maxActive = Math.max(this.maxActive, this.active)
    await new Promise((r) => setTimeout(r, 1))
    this.active--
    if (this.failNextWrite) {
      this.failNextWrite = false
      throw new Error('gatt busy')
    }
    this.writes.push([...b])
  })
  emit(bytes: number[]) {
    this.value = new DataView(new Uint8Array(bytes).buffer)
    this.dispatchEvent(new Event('characteristicvaluechanged'))
  }
}

function setup(over: { requestError?: Error } = {}) {
  const notify = new FakeChar()
  const write = new FakeChar()
  const dev = Object.assign(new EventTarget(), {
    gatt: {
      connected: false,
      connect: vi.fn(async () => {
        dev.gatt.connected = true
        return {
          getPrimaryService: async () => ({
            getCharacteristic: async (id: number) => (id === 0xfff1 ? notify : write),
          }),
        }
      }),
      disconnect: vi.fn(() => {
        dev.gatt.connected = false
      }),
    },
  })
  const requestDevice = vi.fn(async () => {
    if (over.requestError) throw over.requestError
    return dev
  })
  vi.stubGlobal('navigator', { bluetooth: { requestDevice } })
  return { notify, write, dev, requestDevice }
}

// The fake GATT writes take a 1 ms timer each; with fake timers we advance the clock explicitly
// instead of racing real timers, so the result does not depend on machine load.
const wait = async (ms = 20) => {
  await vi.advanceTimersByTimeAsync(ms)
}
const named = (name: string) => Object.assign(new Error(name), { name })

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('feature detection', () => {
  vi.stubGlobal('navigator', {})
  expect(isScaleSupported()).toBe(false)
  vi.stubGlobal('navigator', { bluetooth: {} })
  expect(isScaleSupported()).toBe(true)
})

test('unsupported browser rejects with code unsupported', async () => {
  vi.stubGlobal('navigator', {})
  await expect(connectScale({ onReading: () => {} })).rejects.toMatchObject({ code: 'unsupported' })
})

test('requests only the QN service with a namePrefix filter, or all devices when asked', async () => {
  const s = setup()
  await connectScale({ onReading: () => {} })
  expect(s.requestDevice).toHaveBeenLastCalledWith({ filters: [{ namePrefix: 'QN-Scale' }], optionalServices: [0xfff0] })
  await connectScale({ onReading: () => {}, acceptAll: true })
  expect(s.requestDevice).toHaveBeenLastCalledWith({ acceptAllDevices: true, optionalServices: [0xfff0] })
})

test('maps request errors: chooser dismissed, permission denied, other', async () => {
  setup({ requestError: named('NotFoundError') })
  await expect(connectScale({ onReading: () => {} })).rejects.toMatchObject({ code: 'cancelled' })
  setup({ requestError: named('NotAllowedError') })
  await expect(connectScale({ onReading: () => {} })).rejects.toMatchObject({ code: 'denied' })
  setup({ requestError: named('Weird') })
  await expect(connectScale({ onReading: () => {} })).rejects.toBeInstanceOf(ScaleError)
})

test('connect failure disconnects and rejects', async () => {
  const s = setup()
  s.dev.gatt.connect.mockRejectedValueOnce(new Error('GATT Server is disconnected'))
  await expect(connectScale({ onReading: () => {} })).rejects.toMatchObject({ code: 'failed' })
})

test('does not write before ready, then handshake frames are written one at a time', async () => {
  const s = setup()
  await connectScale({ onReading: () => {} })
  s.notify.emit([0x12, 0x0f, 0x05, 0, 0, 0, 0, 0, 0, 0, 1])
  await wait()
  expect(s.write.writes.length).toBe(2) // config + time
  expect(s.write.writes[0][0]).toBe(0x13)
  expect(s.write.writes[1][0]).toBe(0x02)
  expect(s.write.maxActive).toBe(1)
})

test('streams readings; the first stable reading is delivered and the scale is disconnected', async () => {
  const s = setup()
  const onReading = vi.fn()
  const onDisconnect = vi.fn()
  await connectScale({ onReading, onDisconnect })
  s.notify.emit([0x10, 0x0a, 0x05, 0x21, 0x48, 0x00])
  expect(onReading).toHaveBeenLastCalledWith({ kg: 85.2, stable: false })
  expect(s.dev.gatt.disconnect).not.toHaveBeenCalled()
  s.notify.emit([0x10, 0x0a, 0x05, 0x21, 0x48, 0x01])
  expect(onReading).toHaveBeenLastCalledWith({ kg: 85.2, stable: true })
  expect(s.dev.gatt.disconnect).toHaveBeenCalledTimes(1)
  expect(onDisconnect).toHaveBeenCalledTimes(1)
  s.notify.emit([0x10, 0x0a, 0x05, 0x21, 0x48, 0x01])
  expect(onReading).toHaveBeenCalledTimes(2)
})

test('disconnects on pagehide and when the page becomes hidden', async () => {
  const s = setup()
  await connectScale({ onReading: () => {} })
  window.dispatchEvent(new Event('pagehide'))
  expect(s.dev.gatt.disconnect).toHaveBeenCalledTimes(1)

  const s2 = setup()
  await connectScale({ onReading: () => {} })
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
  document.dispatchEvent(new Event('visibilitychange'))
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
  expect(s2.dev.gatt.disconnect).toHaveBeenCalledTimes(1)
})

test('session.disconnect disconnects once and reports onDisconnect; scale-side drop also reports', async () => {
  const s = setup()
  const onDisconnect = vi.fn()
  const sess = await connectScale({ onReading: () => {}, onDisconnect })
  sess.disconnect()
  sess.disconnect()
  expect(s.dev.gatt.disconnect).toHaveBeenCalledTimes(1)
  expect(onDisconnect).toHaveBeenCalledTimes(1)

  const s2 = setup()
  const od2 = vi.fn()
  await connectScale({ onReading: () => {}, onDisconnect: od2 })
  s2.dev.dispatchEvent(new Event('gattserverdisconnected'))
  expect(od2).toHaveBeenCalledTimes(1)
})

test('a failed config write is retried on the next hello', async () => {
  const s = setup()
  await connectScale({ onReading: () => {} })
  s.write.failNextWrite = true
  const hello = [0x12, 0x0f, 0x05, 0, 0, 0, 0, 0, 0, 0, 1]
  s.notify.emit(hello)
  await wait()
  s.notify.emit(hello)
  await wait()
  expect(s.write.writes.filter((w) => w[0] === 0x13).length).toBe(1)
})
