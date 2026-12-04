import { QnDecoder, checksum, qnTime, withCs } from './qnScale'

const dv = (bytes: number[]) => new DataView(new Uint8Array(bytes).buffer)

test('checksum is the byte sum mod 256 and withCs appends it', () => {
  expect(checksum([0x13, 0x09, 0xff])).toBe(0x1b)
  expect(checksum([0xff, 0xff, 0x03])).toBe(0x01)
  expect(withCs([1, 2, 3])).toEqual([1, 2, 3, 6])
})

test('qnTime is seconds since the scale epoch (unix 946702800), little endian', () => {
  const t = qnTime(new Date((946702800 + 0x01020304) * 1000))
  expect(t).toEqual([0x04, 0x03, 0x02, 0x01])
  expect(qnTime(new Date((946702800 + 0xf0000000) * 1000))[3]).toBe(0xf0)
})

const NOW = new Date((946702800 + 0x01020304) * 1000)
const TIME = [0x04, 0x03, 0x02, 0x01]
const ready = (P = 0x05) => {
  const d = new QnDecoder(() => NOW)
  d.setReady()
  d.handle(dv([0x00, 0x00, P])) // capture protocol byte before ready? (see next test)
  return d
}

test('frames before ready are ignored but the protocol byte is captured', () => {
  const d = new QnDecoder(() => NOW)
  expect(d.handle(dv([0x12, 0x0f, 0x05, 0, 0, 0, 0, 0, 0, 0, 1]))).toEqual({ send: [] })
  d.setReady()
  const r = d.handle(dv([0x12, 0x0f, 0x99, 0, 0, 0, 0, 0, 0, 0, 1]))
  // protocol stays the first one seen (0x05)
  expect(r.send[0]).toEqual(withCs([0x13, 0x09, 0x05, 0x01, 0x10, 0, 0, 0]))
})

test('frames shorter than 3 bytes are ignored', () => {
  const d = new QnDecoder(() => NOW)
  d.setReady()
  expect(d.handle(dv([0x12, 0x01]))).toEqual({ send: [] })
})

test('hello (0x12) sends config then time, once only', () => {
  const d = ready()
  const hello = dv([0x12, 0x0f, 0x05, 0, 0, 0, 0, 0, 0, 0, 1])
  const r = d.handle(hello)
  expect(r.send).toEqual([withCs([0x13, 0x09, 0x05, 0x01, 0x10, 0, 0, 0]), [0x02, ...TIME]])
  expect(d.handle(hello).send).toEqual([])
})

test('config can be re-sent after the config write failed', () => {
  const d = ready()
  const hello = dv([0x12, 0x0f, 0x05, 0, 0, 0, 0, 0, 0, 0, 1])
  d.handle(hello)
  d.configWriteFailed()
  expect(d.handle(hello).send.length).toBe(2)
})

test('time request (0x14) answers at most three times', () => {
  const d = ready()
  const req = dv([0x14, 0x08, 0x05])
  for (let i = 0; i < 3; i++) expect(d.handle(req).send).toEqual([withCs([0x20, 0x08, 0x05, ...TIME])])
  expect(d.handle(req).send).toEqual([])
})

test('finish (0x21) sends two 0xA0 frames and the stored-data query', () => {
  const d = ready()
  const r = d.handle(dv([0x21, 0x06, 0x05]))
  expect(r.send).toEqual([
    withCs([0xa0, 0x0d, 0x04, 0xfe, 0, 0, 0, 0, 0, 0, 0, 0]),
    withCs([0xa0, 0x0d, 0x02, 0x01, 0x00, 0x08, 0x00, 0x21, 0x06, 0xb8, 0x04, 0x02]),
    withCs([0x22, 0x06, 0x05, 0x00, 0x03]),
  ])
})

test('original layout: weight at bytes 3-4, factor 100, stable flag at byte 5', () => {
  const d = ready()
  // 8520 / 100 = 85.2 kg
  const live = d.handle(dv([0x10, 0x0a, 0x05, 0x21, 0x48, 0x00, 0, 0, 0, 0]))
  expect(live.reading?.kg).toBeCloseTo(85.2, 5)
  expect(live.reading?.stable).toBe(false)
  const st = d.handle(dv([0x10, 0x0a, 0x05, 0x21, 0x48, 0x01, 0, 0, 0, 0]))
  expect(st.reading).toEqual({ kg: 85.2, stable: true })
  expect(st.send).toEqual([]) // no ack unless protocol 0xff
})

test('kg sanity: readings outside 2-300 kg are rejected, not rescaled', () => {
  const d = ready()
  expect(d.handle(dv([0x10, 0x0a, 0x05, 0x03, 0x54, 0x00])).reading?.kg).toBeCloseTo(8.52, 5)
  // raw 1 (0.01 kg), raw 85 (0.85 kg), raw 0xFFFF (655.35 kg), raw 30100 (301 kg): no reading
  expect(d.handle(dv([0x10, 0x0a, 0x05, 0x00, 0x01, 0x01])).reading).toBeUndefined()
  expect(d.handle(dv([0x10, 0x0a, 0x05, 0x00, 0x55, 0x00])).reading).toBeUndefined()
  expect(d.handle(dv([0x10, 0x0a, 0x05, 0xff, 0xff, 0x01])).reading).toBeUndefined()
  expect(d.handle(dv([0x10, 0x0a, 0x05, 0x75, 0x94, 0x01])).reading).toBeUndefined()
  // 260 kg and 300 kg are kept as they are
  expect(d.handle(dv([0x10, 0x0a, 0x05, 0x65, 0x90, 0x00])).reading?.kg).toBeCloseTo(260, 5)
  expect(d.handle(dv([0x10, 0x0a, 0x05, 0x75, 0x30, 0x00])).reading?.kg).toBeCloseTo(300, 5)
})

test('0x21 replies are capped at 3 per connection', () => {
  const d = ready()
  for (let i = 0; i < 3; i++) expect(d.handle(dv([0x21, 0x06, 0x05])).send.length).toBe(3)
  expect(d.handle(dv([0x21, 0x06, 0x05])).send).toEqual([])
})

test('zero raw weight produces no reading', () => {
  const d = ready()
  expect(d.handle(dv([0x10, 0x0a, 0x05, 0x00, 0x00, 0x00])).reading).toBeUndefined()
})

test('ES layout (hello byte 10 != 1 -> factor 10): weight at bytes 5-6, stable via byte 4', () => {
  const d = ready()
  d.handle(dv([0x12, 0x0f, 0x05, 0, 0, 0, 0, 0, 0, 0, 0]))
  // byte4 = 1 (live, P != 0xff -> stable per spike), weight 852/10 = 85.2
  const a = d.handle(dv([0x10, 0x0c, 0x05, 0x00, 0x01, 0x03, 0x54, 0, 0, 0, 0]))
  expect(a.reading).toEqual({ kg: 85.2, stable: true })
  const b = d.handle(dv([0x10, 0x0c, 0x05, 0x00, 0x00, 0x03, 0x54, 0, 0, 0, 0]))
  expect(b.reading?.stable).toBe(false)
  const c = d.handle(dv([0x10, 0x0c, 0x05, 0x00, 0x02, 0x03, 0x54, 0, 0, 0, 0]))
  expect(c.reading?.stable).toBe(true)
})

test('protocol 0xff: ES stable only on byte4 == 2, and stable frames are acked up to 20 times', () => {
  const d = ready(0xff)
  d.handle(dv([0x12, 0x0f, 0xff, 0, 0, 0, 0, 0, 0, 0, 0]))
  const one = d.handle(dv([0x10, 0x0c, 0xff, 0x00, 0x01, 0x03, 0x54, 0, 0, 0, 0]))
  expect(one.reading?.stable).toBe(false)
  expect(one.send).toEqual([])
  const frame = dv([0x10, 0x0c, 0xff, 0x00, 0x02, 0x03, 0x54, 0, 0, 0, 0])
  for (let i = 0; i < 20; i++) expect(d.handle(frame).send).toEqual([withCs([0x1f, 0x05, 0xff, 0x10])])
  expect(d.handle(frame).send).toEqual([])
})
