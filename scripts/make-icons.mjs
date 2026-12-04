// Generates PNG icons by hand (no dependencies): node scripts/make-icons.mjs
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'

const BG = [0x0a, 0x0a, 0x0d]
const RED = [0xe5, 0x24, 0x2b]
const BLUE = [0x2f, 0x6b, 0xff]

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function encodePng(size, pixel) {
  const raw = Buffer.alloc((size * 3 + 1) * size)
  for (let y = 0; y < size; y++) {
    const row = y * (size * 3 + 1)
    raw[row] = 0
    for (let x = 0; x < size; x++) {
      const [r, g, b] = pixel(x / size, y / size)
      raw.set([r, g, b], row + 1 + x * 3)
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// Dumbbell geometry in unit coordinates, scaled about the centre by `s`.
function dumbbell(s) {
  const rect = (x0, y0, x1, y1) => (u, v) => u >= x0 && u <= x1 && v >= y0 && v <= y1
  const t = (n, axis) => 0.5 + (n - 0.5) * s
  const R = (x0, y0, x1, y1) => rect(t(x0), t(y0), t(x1), t(y1))
  const bar = R(0.2, 0.46, 0.8, 0.54)
  const plates = [R(0.24, 0.3, 0.32, 0.7), R(0.68, 0.3, 0.76, 0.7)]
  const inner = [R(0.32, 0.36, 0.38, 0.64), R(0.62, 0.36, 0.68, 0.64)]
  const outer = [R(0.16, 0.38, 0.24, 0.62), R(0.76, 0.38, 0.84, 0.62)]
  return (u, v) => {
    if (inner.some((f) => f(u, v))) return BLUE
    if (plates.some((f) => f(u, v)) || outer.some((f) => f(u, v)) || bar(u, v)) return RED
    return BG
  }
}

const make = (size, scale) => {
  const shape = dumbbell(scale)
  const SS = 3 // supersampling for smooth edges
  return encodePng(size, (u, v) => {
    let r = 0, g = 0, b = 0
    for (let i = 0; i < SS; i++)
      for (let j = 0; j < SS; j++) {
        const c = shape(u + (i + 0.5) / SS / size - 0.5 / size, v + (j + 0.5) / SS / size - 0.5 / size)
        r += c[0]; g += c[1]; b += c[2]
      }
    const n = SS * SS
    return [Math.round(r / n), Math.round(g / n), Math.round(b / n)]
  })
}

mkdirSync('public/icons', { recursive: true })
writeFileSync('public/icons/icon-192.png', make(192, 1))
writeFileSync('public/icons/icon-180.png', make(180, 1))
writeFileSync('public/icons/icon-512.png', make(512, 1))
// Maskable: keep the mark inside the central safe zone (~60%).
writeFileSync('public/icons/icon-maskable-512.png', make(512, 0.7))
console.log('icons written')
