export interface SpeechEngine {
  isAvailable(): boolean
  listen(lang: string): Promise<string>
}

interface RecognitionResult {
  isFinal: boolean
  0?: { transcript: string }
}
interface RecognitionEvent {
  resultIndex?: number
  results: ArrayLike<RecognitionResult>
}
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives?: number
  onresult: ((e: RecognitionEvent) => void) | null
  onerror: ((e: { error?: string; message?: string }) => void) | null
  onend: (() => void) | null
  start(): void
}
type RecognitionCtor = new () => Recognition

export function createWebSpeechEngine(win: Window = window): SpeechEngine {
  const w = win as unknown as {
    SpeechRecognition?: RecognitionCtor
    webkitSpeechRecognition?: RecognitionCtor
  }
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition

  return {
    isAvailable: () => Ctor !== undefined,
    listen(lang) {
      return new Promise<string>((resolve, reject) => {
        if (!Ctor) {
          reject(new Error('not-supported'))
          return
        }
        let settled = false
        let retried = false
        const finish = (fn: () => void) => {
          if (settled) return
          settled = true
          fn()
        }
        try {
          const rec = new Ctor()
          rec.lang = lang
          rec.continuous = false
          rec.interimResults = false
          rec.maxAlternatives = 1
          rec.onresult = (e) => {
            for (let i = e.resultIndex ?? 0; i < e.results.length; i++) {
              const r = e.results[i]
              const transcript = r[0]?.transcript?.trim()
              if (r.isFinal && transcript) {
                finish(() => resolve(transcript))
                return
              }
            }
          }
          rec.onerror = (e) => {
            // Some browsers (iPhone Safari) do not know en-IN: try plain US English once.
            if (e.error === 'language-not-supported' && lang !== 'en-US' && !retried) {
              retried = true
              settled = true
              createWebSpeechEngine(win).listen('en-US').then(resolve, reject)
              return
            }
            finish(() => reject(new Error(e.error || e.message || 'speech-error')))
          }
          rec.onend = () => finish(() => reject(new Error('no-speech')))
          rec.start()
        } catch (err) {
          finish(() => reject(err instanceof Error ? err : new Error('speech-error')))
        }
      })
    },
  }
}

export interface VoiceLike {
  name: string
  lang: string
}

export const MALE_PITCH = 0.7
export const AUTO_VOICE = 'auto'

const MALE_NAMES = /\b(ravi|rishi|prabhat|david|mark|george|daniel|alex|guy|james|richard|male)\b/i
const FEMALE_NAMES = /female|heera|zira|hazel|susan|samantha|veena|lekha|neerja|aria|jenny|sonia|libby|karen|moira|tessa|fiona|kalpana|swara|natasha|clara/i

const isMale = (name: string) => MALE_NAMES.test(name) && !FEMALE_NAMES.test(name)

/**
 * Chooses a voice. A named voice wins if it still exists; otherwise the
 * best male-sounding English voice (en-IN first, then en-GB, en-US, any en).
 * Returns null when no male voice can be identified.
 */
export function pickVoice<T extends VoiceLike>(voices: readonly T[], lang = 'en-IN', chosen?: string): T | null {
  if (chosen && chosen !== AUTO_VOICE) {
    const exact = voices.find((x) => x.name === chosen)
    if (exact) return exact
  }
  const male = voices.filter((x) => isMale(x.name) && /^en\b/i.test(x.lang.replace('_', '-')))
  const order = [lang, 'en-IN', 'en-GB', 'en-US', 'en']
  for (const l of order) {
    const hit = male.find((x) => x.lang.replace('_', '-').toLowerCase() === l.toLowerCase())
    if (hit) return hit
  }
  return male[0] ?? null
}

type Synth = {
  speak(u: unknown): void
  getVoices?(): SpeechSynthesisVoice[]
  addEventListener?(type: string, cb: () => void): void
}

/** Voices load asynchronously in Chrome; resolves once available (or after a short wait). */
export function loadVoices(synth: Synth | undefined = (globalThis as { speechSynthesis?: Synth }).speechSynthesis): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    try {
      const now = synth?.getVoices?.() ?? []
      if (now.length || !synth?.addEventListener) return resolve(now)
      const done = () => resolve(synth.getVoices?.() ?? [])
      synth.addEventListener('voiceschanged', done)
      setTimeout(done, 1500)
    } catch {
      resolve([])
    }
  })
}

/** Speaks text aloud, preferring a male English voice; silent no-op when unsupported. */
export function speak(text: string, lang = 'en-IN', voiceName: string = AUTO_VOICE): void {
  try {
    const g = globalThis as unknown as {
      speechSynthesis?: Synth
      SpeechSynthesisUtterance?: new (text: string) => { lang: string; pitch: number; voice: unknown }
    }
    if (!g.speechSynthesis || !g.SpeechSynthesisUtterance) return
    const u = new g.SpeechSynthesisUtterance(text)
    u.lang = lang
    const voice = pickVoice(g.speechSynthesis.getVoices?.() ?? [], lang, voiceName)
    if (voice) {
      u.voice = voice
      u.lang = voice.lang
      const explicit = voiceName !== AUTO_VOICE && voice.name === voiceName
      if (!explicit && !isMale(voice.name)) u.pitch = MALE_PITCH
    } else if (voiceName === AUTO_VOICE) {
      u.pitch = MALE_PITCH
    }
    g.speechSynthesis.speak(u)
  } catch {
    // ignore: voice output is best-effort
  }
}

export const VOICE_BLOCKED_MESSAGE =
  'Voice needs HTTPS or localhost and microphone permission; you can type instead.'

const IOS = /iPhone|iPad|iPod/

/** The mic help text, with the iPhone-specific reasons when on an iPhone. */
export function voiceBlockedMessage(ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent, standalone?: boolean): string {
  if (!IOS.test(ua)) return VOICE_BLOCKED_MESSAGE
  const home = standalone ?? (typeof navigator !== 'undefined' && (navigator as unknown as { standalone?: boolean }).standalone === true)
  return home
    ? 'On iPhone, voice does not work in the home-screen app. Open this app in Safari to use voice, or type instead.'
    : 'On iPhone: open this page in Safari, turn on Dictation (Settings, General, Keyboard, Enable Dictation) and allow the microphone for Safari. You can type instead.'
}

/** True when the error means the browser blocked the mic (permission or insecure origin). */
export const isMicBlocked = (err: unknown): boolean =>
  err instanceof Error && /not-allowed|service-not-allowed/.test(err.message)

/** True on plain-http pages (other than localhost), where Chrome blocks recognition. */
export const isInsecureOrigin = (): boolean =>
  typeof window !== 'undefined' && window.isSecureContext === false
