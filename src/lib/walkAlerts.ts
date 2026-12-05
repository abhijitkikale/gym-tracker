import { speak } from '../voice/speech'

/** Loud beeps via Web Audio. Best effort: never throws. */
export function beeps(count = 3): void {
  try {
    const Ctor = (globalThis as unknown as { AudioContext?: new () => AudioContext }).AudioContext
    if (!Ctor) return
    const ctx = new Ctor()
    for (let i = 0; i < count; i++) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'square'
      osc.frequency.value = 1000
      gain.gain.value = 0.6
      osc.connect(gain)
      gain.connect(ctx.destination)
      const t = ctx.currentTime + i * 0.3
      osc.start(t)
      osc.stop(t + 0.15)
    }
    setTimeout(() => void ctx.close?.(), count * 300 + 300)
  } catch {
    // best effort
  }
}

function alertWith(text: string, vibrate: number[] | null, lang?: string, voiceName?: string): void {
  try {
    speak(text, lang, voiceName)
  } catch {
    // best effort
  }
  beeps(3)
  try {
    if (vibrate) navigator.vibrate?.(vibrate)
  } catch {
    // best effort
  }
}

export const alertPaused = (lang?: string, voiceName?: string) => alertWith('Walk paused. Screen locked.', null, lang, voiceName)

export const alertResumed = (gapMs: number, lang?: string, voiceName?: string) => {
  const m = Math.max(1, Math.round(gapMs / 60000))
  alertWith(`Walk resumed. Screen was off for ${m} ${m === 1 ? 'minute' : 'minutes'}.`, [300, 150, 300, 150, 300], lang, voiceName)
}

/** One second of 8 kHz mono silence as a WAV. */
export function silentWav(): Uint8Array {
  const n = 8000
  const b = new Uint8Array(44 + n)
  const v = new DataView(b.buffer)
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF')
  v.setUint32(4, 36 + n, true)
  str(8, 'WAVEfmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, 8000, true)
  v.setUint32(28, 8000, true)
  v.setUint16(32, 1, true)
  v.setUint16(34, 8, true)
  str(36, 'data')
  v.setUint32(40, n, true)
  b.fill(128, 44) // 8-bit PCM silence is 128
  return b
}

/** Experimental: loop an inaudible clip so the browser may treat the page as playing media. Returns a stop function. */
export function startSilentLoop(): () => void {
  try {
    const url = URL.createObjectURL(new Blob([silentWav() as BlobPart], { type: 'audio/wav' }))
    const a = new Audio(url)
    a.loop = true
    a.volume = 0.01
    void Promise.resolve(a.play()).catch(() => {})
    return () => {
      try {
        a.pause()
        URL.revokeObjectURL(url)
      } catch {
        // ignore
      }
    }
  } catch {
    return () => {}
  }
}
