import { QnDecoder, type QnReading } from './qnScale'

export type ScaleErrorCode = 'unsupported' | 'cancelled' | 'denied' | 'failed'

export class ScaleError extends Error {
  constructor(
    public code: ScaleErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'ScaleError'
  }
}

export interface ScaleSession {
  disconnect(): void
}

export interface ConnectOptions {
  /** Called for every weight frame. After the first stable one the scale is disconnected. */
  onReading: (r: QnReading) => void
  /** Called when the connection ends for any reason (including our own disconnect). */
  onDisconnect?: () => void
  /** Show every Bluetooth device instead of only "QN-Scale*". */
  acceptAll?: boolean
}

const SERVICE = 0xfff0
const NOTIFY = 0xfff1
const WRITE = 0xfff2

// Minimal Web Bluetooth typings (the DOM lib does not include them).
interface BtChar extends EventTarget {
  value?: DataView
  startNotifications(): Promise<unknown>
  stopNotifications?(): Promise<unknown>
  writeValueWithResponse?(v: BufferSource): Promise<void>
  writeValue?(v: BufferSource): Promise<void>
}
interface BtDevice extends EventTarget {
  gatt?: {
    connected: boolean
    connect(): Promise<{ getPrimaryService(s: number): Promise<{ getCharacteristic(c: number): Promise<BtChar> }> }>
    disconnect(): void
  }
}
interface Bt {
  requestDevice(o: object): Promise<BtDevice>
}

const bluetooth = (): Bt | undefined => (globalThis.navigator as unknown as { bluetooth?: Bt } | undefined)?.bluetooth

export const isScaleSupported = (): boolean => !!bluetooth()

function classify(e: unknown): ScaleError {
  const name = (e as { name?: string })?.name
  const msg = (e as { message?: string })?.message ?? ''
  if (name === 'NotFoundError') return new ScaleError('cancelled', 'No scale was chosen.')
  if (name === 'SecurityError' || name === 'NotAllowedError') {
    return new ScaleError('denied', 'Bluetooth permission was denied. Allow Bluetooth for this site and try again.')
  }
  return new ScaleError('failed', msg || 'Could not connect to the scale.')
}

/**
 * Pick a scale, connect, run the QN handshake and stream readings.
 * Resolves once the scale is subscribed and the handshake can start; rejects with ScaleError.
 */
export async function connectScale(opts: ConnectOptions): Promise<ScaleSession> {
  const bt = bluetooth()
  if (!bt) throw new ScaleError('unsupported', 'Web Bluetooth is not available in this browser.')

  let device: BtDevice
  try {
    device = await bt.requestDevice(
      opts.acceptAll
        ? { acceptAllDevices: true, optionalServices: [SERVICE] }
        : { filters: [{ namePrefix: 'QN-Scale' }], optionalServices: [SERVICE] },
    )
  } catch (e) {
    throw classify(e)
  }

  const decoder = new QnDecoder()
  let notify: BtChar | undefined
  let closed = false
  let sendChain: Promise<unknown> = Promise.resolve()

  const onChanged = (ev: Event) => {
    const v = (ev.target as BtChar).value
    if (closed || !v) return
    let result
    try {
      result = decoder.handle(v)
    } catch {
      return
    }
    for (const frame of result.send) send(frame, frame === result.send[0] && v.getUint8(0) === 0x12)
    if (result.reading) {
      opts.onReading(result.reading)
      if (result.reading.stable) session.disconnect()
    }
  }

  const onGattDisconnected = () => {
    if (!closed) cleanup()
  }
  const onHidden = () => {
    if (document.hidden) session.disconnect()
  }
  const onPageHide = () => session.disconnect()

  function cleanup() {
    closed = true
    window.removeEventListener('pagehide', onPageHide)
    document.removeEventListener('visibilitychange', onHidden)
    device.removeEventListener('gattserverdisconnected', onGattDisconnected)
    notify?.removeEventListener('characteristicvaluechanged', onChanged)
    opts.onDisconnect?.()
  }

  const session: ScaleSession = {
    disconnect() {
      if (!closed) cleanup()
      try {
        if (device.gatt?.connected) device.gatt.disconnect()
      } catch {
        // already gone
      }
    },
  }

  // One GATT write at a time, with response; overlapping operations fail on real scales.
  let writeChar: BtChar | undefined
  function send(frame: number[], isConfig: boolean) {
    sendChain = sendChain.then(async () => {
      if (closed || !writeChar) return
      const bytes = new Uint8Array(frame)
      try {
        if (writeChar.writeValueWithResponse) await writeChar.writeValueWithResponse(bytes)
        else await writeChar.writeValue?.(bytes)
      } catch {
        if (isConfig) decoder.configWriteFailed()
      }
    })
  }

  window.addEventListener('pagehide', onPageHide)
  document.addEventListener('visibilitychange', onHidden)
  device.addEventListener('gattserverdisconnected', onGattDisconnected)

  try {
    if (!device.gatt) throw new ScaleError('failed', 'This device has no Bluetooth connection.')
    const server = await device.gatt.connect()
    const service = await server.getPrimaryService(SERVICE)
    writeChar = await service.getCharacteristic(WRITE)
    notify = await service.getCharacteristic(NOTIFY)
    notify.addEventListener('characteristicvaluechanged', onChanged)
    await notify.startNotifications()
    if (closed) throw new ScaleError('failed', 'Connection closed.')
    // Everything is subscribed: only now may the handshake write.
    decoder.setReady()
  } catch (e) {
    session.disconnect()
    throw e instanceof ScaleError ? e : classify(e)
  }
  return session
}
