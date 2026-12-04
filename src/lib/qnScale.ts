// QN-Scale (Qingniu) protocol, ported from the verified Web Bluetooth spike.
// Service 0xFFF0, notify 0xFFF1, write 0xFFF2. Pure logic only; no Bluetooth here.

export const checksum = (arr: number[]): number => arr.reduce((a, b) => a + b, 0) & 0xff
export const withCs = (arr: number[]): number[] => [...arr, checksum(arr)]

/** Seconds since the scale's epoch, little endian (4 bytes). */
export function qnTime(now: Date = new Date()): number[] {
  const ts = Math.floor(now.getTime() / 1000) - 946702800
  return [ts & 255, (ts >> 8) & 255, (ts >> 16) & 255, (ts >>> 24) & 255]
}

export const MIN_KG = 2
export const MAX_KG = 300

export interface QnReading {
  kg: number
  stable: boolean
}

export interface QnResult {
  /** Frames to write, in order, one at a time. */
  send: number[][]
  reading?: QnReading
}

export class QnDecoder {
  private ready = false
  private proto: number | null = null
  private scaleFactor = 100
  private cfgSent = false
  private timeSent = 0
  private ackCount = 0
  private initSent = 0

  constructor(private now: () => Date = () => new Date()) {}

  /** Call once all GATT reads/subscriptions are done; earlier frames are ignored. */
  setReady(): void {
    this.ready = true
  }

  /** The config write failed; allow it to be sent again on the next hello. */
  configWriteFailed(): void {
    this.cfgSent = false
  }

  handle(v: DataView): QnResult {
    const none: QnResult = { send: [] }
    if (v.byteLength < 3) return none
    const op = v.getUint8(0)
    if (this.proto === null) this.proto = v.getUint8(2)
    if (!this.ready) return none
    const P = this.proto
    const b = (i: number) => (v.byteLength > i ? v.getUint8(i) : 0)
    const be = (i: number) => (b(i) << 8) | b(i + 1)

    if (op === 0x12) {
      if (v.byteLength > 10) this.scaleFactor = b(10) === 1 ? 100 : 10
      if (this.cfgSent) return none
      this.cfgSent = true
      return {
        send: [withCs([0x13, 0x09, P, 0x01, 0x10, 0x00, 0x00, 0x00]), [0x02, ...qnTime(this.now())]],
      }
    }
    if (op === 0x14) {
      if (this.timeSent++ < 3) return { send: [withCs([0x20, 0x08, P, ...qnTime(this.now())])] }
      return none
    }
    if (op === 0x21) {
      if (this.initSent++ >= 3) return none
      return {
        send: [
          withCs([0xa0, 0x0d, 0x04, 0xfe, 0, 0, 0, 0, 0, 0, 0, 0]),
          withCs([0xa0, 0x0d, 0x02, 0x01, 0x00, 0x08, 0x00, 0x21, 0x06, 0xb8, 0x04, 0x02]),
          withCs([0x22, 0x06, P, 0x00, 0x03]),
        ],
      }
    }
    if (op === 0x10) {
      const es = b(4) <= 2 && this.scaleFactor === 10
      const raw = es ? be(5) : be(3)
      const stable = es ? b(4) === 2 || (P !== 0xff && b(4) === 1) : b(5) === 1
      const kg = raw / this.scaleFactor
      const out: QnResult = { send: [] }
      // Implausible weights are dropped, never rescaled into a plausible-looking wrong value.
      if (Number.isFinite(kg) && kg >= MIN_KG && kg <= MAX_KG) out.reading = { kg, stable }
      if (stable && P === 0xff && this.ackCount++ < 20) out.send.push(withCs([0x1f, 0x05, P, 0x10]))
      return out
    }
    return none
  }
}
