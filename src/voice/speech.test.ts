import { describe, it, expect, vi } from 'vitest'
import { createWebSpeechEngine, speak } from './speech'

type Handler = ((e: unknown) => void) | null
class FakeRecognition {
  static last: FakeRecognition
  lang = ''
  continuous = true
  interimResults = true
  onresult: Handler = null
  onerror: Handler = null
  onend: Handler = null
  start = vi.fn()
  constructor() { FakeRecognition.last = this }
}
const result = (t: string, isFinal = true) => ({
  results: [Object.assign([{ transcript: t }], { isFinal })],
  resultIndex: 0,
})
const winWith = (key: string) => ({ [key]: FakeRecognition }) as unknown as Window

describe('createWebSpeechEngine', () => {
  it('is unavailable without an API', () => {
    expect(createWebSpeechEngine({} as Window).isAvailable()).toBe(false)
  })
  it('is available with webkitSpeechRecognition or SpeechRecognition', () => {
    expect(createWebSpeechEngine(winWith('webkitSpeechRecognition')).isAvailable()).toBe(true)
    expect(createWebSpeechEngine(winWith('SpeechRecognition')).isAvailable()).toBe(true)
  })
  it('resolves with the first final transcript', async () => {
    const eng = createWebSpeechEngine(winWith('webkitSpeechRecognition'))
    const p = eng.listen('en-IN')
    const r = FakeRecognition.last
    expect(r.lang).toBe('en-IN')
    expect(r.continuous).toBe(false)
    expect(r.start).toHaveBeenCalled()
    r.onresult!(result('sixty kilos ten reps'))
    await expect(p).resolves.toBe('sixty kilos ten reps')
  })
  it('rejects with the error code', async () => {
    const eng = createWebSpeechEngine(winWith('webkitSpeechRecognition'))
    const p = eng.listen('en-IN')
    FakeRecognition.last.onerror!({ error: 'not-allowed' })
    await expect(p).rejects.toThrow('not-allowed')
  })
  it('rejects with no-speech when it ends with nothing', async () => {
    const eng = createWebSpeechEngine(winWith('webkitSpeechRecognition'))
    const p = eng.listen('en-IN')
    FakeRecognition.last.onend!({})
    await expect(p).rejects.toThrow('no-speech')
  })
  it('rejects when listen is unavailable', async () => {
    await expect(createWebSpeechEngine({} as Window).listen('en-IN')).rejects.toThrow()
  })
  it('rejects if start throws', async () => {
    const eng = createWebSpeechEngine(winWith('webkitSpeechRecognition'))
    const orig = FakeRecognition.prototype
    void orig
    class Bad extends FakeRecognition { start = vi.fn(() => { throw new Error('busy') }) }
    const e2 = createWebSpeechEngine({ SpeechRecognition: Bad } as unknown as Window)
    void eng
    await expect(e2.listen('en-IN')).rejects.toThrow('busy')
  })
})

describe('speak', () => {
  it('does nothing when unsupported', () => {
    expect(() => speak('hi')).not.toThrow()
  })
  it('speaks with an utterance', () => {
    const spoken: unknown[] = []
    vi.stubGlobal('SpeechSynthesisUtterance', class { lang = ''; constructor(public text: string) {} })
    vi.stubGlobal('speechSynthesis', { speak: (u: unknown) => spoken.push(u) })
    speak('one', 'en-IN')
    expect(spoken).toHaveLength(1)
    expect(spoken[0]).toMatchObject({ text: 'one', lang: 'en-IN' })
    vi.unstubAllGlobals()
  })
  it('never throws if synthesis fails', () => {
    vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} })
    vi.stubGlobal('speechSynthesis', { speak: () => { throw new Error('x') } })
    expect(() => speak('one')).not.toThrow()
    vi.unstubAllGlobals()
  })
})


import { pickVoice, MALE_PITCH, type VoiceLike } from './speech'

const v = (name: string, lang: string): VoiceLike => ({ name, lang })

describe('pickVoice', () => {
  it('returns null for no voices', () => {
    expect(pickVoice([], 'en-IN')).toBeNull()
  })
  it('prefers a male en-IN voice', () => {
    const voices = [v('Microsoft Heera - English (India)', 'en-IN'), v('Microsoft Ravi - English (India)', 'en-IN'), v('Microsoft David', 'en-US')]
    expect(pickVoice(voices, 'en-IN')?.name).toContain('Ravi')
  })
  it('falls back through en-GB/en-US to a male name', () => {
    const voices = [v('Microsoft Zira', 'en-US'), v('Microsoft Mark', 'en-US'), v('Google UK English Male', 'en-GB')]
    expect(pickVoice(voices, 'en-IN')?.name).toBe('Google UK English Male')
  })
  it('never picks a female voice', () => {
    const voices = [v('Samantha', 'en-US'), v('Google UK English Female', 'en-GB'), v('Microsoft Aria Online', 'en-US')]
    expect(pickVoice(voices, 'en-IN')).toBeNull()
  })
  it('ignores non-English male voices', () => {
    expect(pickVoice([v('Jorge', 'es-ES'), v('Daniel', 'fr-FR')], 'en-IN')).toBeNull()
  })
  it('honours an explicitly chosen voice name', () => {
    const voices = [v('Microsoft Ravi', 'en-IN'), v('Samantha', 'en-US')]
    expect(pickVoice(voices, 'en-IN', 'Samantha')?.name).toBe('Samantha')
  })
  it('falls back to auto when the chosen voice is gone', () => {
    expect(pickVoice([v('Microsoft Ravi', 'en-IN')], 'en-IN', 'Missing')?.name).toBe('Microsoft Ravi')
  })
})

describe('speak voice selection', () => {
  it('uses a male voice when found', () => {
    const spoken: Record<string, unknown>[] = []
    vi.stubGlobal('SpeechSynthesisUtterance', class { lang = ''; pitch = 1; voice: unknown = null; constructor(public text: string) {} })
    vi.stubGlobal('speechSynthesis', {
      speak: (u: Record<string, unknown>) => spoken.push(u),
      getVoices: () => [v('Microsoft Zira', 'en-US'), v('Microsoft David', 'en-US')],
    })
    speak('one', 'en-IN')
    expect((spoken[0].voice as VoiceLike).name).toBe('Microsoft David')
    expect(spoken[0].pitch).toBe(1)
    vi.unstubAllGlobals()
  })
  it('deepens pitch when no male voice is identified', () => {
    const spoken: Record<string, unknown>[] = []
    vi.stubGlobal('SpeechSynthesisUtterance', class { lang = ''; pitch = 1; voice: unknown = null; constructor(public text: string) {} })
    vi.stubGlobal('speechSynthesis', { speak: (u: Record<string, unknown>) => spoken.push(u), getVoices: () => [v('Samantha', 'en-US')] })
    speak('one', 'en-IN')
    expect(spoken[0].pitch).toBe(MALE_PITCH)
    vi.unstubAllGlobals()
  })
})
