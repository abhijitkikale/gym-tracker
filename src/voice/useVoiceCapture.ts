import { useCallback, useRef, useState } from 'react'
import { isMicBlocked, VOICE_BLOCKED_MESSAGE, type SpeechEngine } from './speech'

export interface VoiceState {
  status: 'listening' | 'heard' | 'failed'
  heard: string
  message: string
}

/** Drives the voice help sheet: listen() resolves to the heard text, or null after a failure (shown in the sheet). */
export function useVoiceCapture(speech: SpeechEngine, lang: string) {
  const [state, setState] = useState<VoiceState | null>(null)
  const run = useRef(0)

  const listen = useCallback(async (): Promise<string | null> => {
    const id = ++run.current
    setState({ status: 'listening', heard: '', message: '' })
    try {
      const text = await speech.listen(lang)
      if (id !== run.current) return null
      setState({ status: 'heard', heard: text, message: '' })
      return text
    } catch (err) {
      if (id !== run.current) return null
      const message = isMicBlocked(err) ? VOICE_BLOCKED_MESSAGE : "I couldn't hear anything. Try again, or type instead."
      setState({ status: 'failed', heard: '', message })
      return null
    }
  }, [speech, lang])

  /** Keeps the sheet open with what was heard and why it could not be used. */
  const reject = useCallback((heard: string, message: string) => setState({ status: 'failed', heard, message }), [])
  const close = useCallback(() => {
    run.current += 1
    setState(null)
  }, [])

  return { state, listen, reject, close }
}
