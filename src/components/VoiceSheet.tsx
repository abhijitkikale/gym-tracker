import type { VoiceState } from '../voice/useVoiceCapture'

interface Props {
  title: string
  /** What to say, in one or two plain sentences. */
  instructions: string
  /** Phrases that really work; shown in quotes. */
  examples: string[]
  state: VoiceState
  onTryAgain: () => void
  onTypeInstead: () => void
}

/** Bottom sheet shown while the microphone is in use: what to say, live status and what was heard. */
export default function VoiceSheet({ title, instructions, examples, state, onTryAgain, onTypeInstead }: Props) {
  const status = state.status === 'listening' ? 'Listening...' : state.message || 'Got it.'
  return (
    <div role="dialog" aria-modal="true" aria-label="Voice help" className="body-sheet voice-help">
      <h2>{title}</h2>
      <p>{instructions}</p>
      <ul>
        {examples.map((e) => (
          <li key={e}>{`"${e}"`}</li>
        ))}
      </ul>
      <p role="status" className="voice-status">{status}</p>
      {state.heard && <p className="voice-heard">{`I heard: ${state.heard}`}</p>}
      <button type="button" className="primary" disabled={state.status === 'listening'} onClick={onTryAgain}>
        Try again
      </button>{' '}
      <button type="button" onClick={onTypeInstead}>Type instead</button>
    </div>
  )
}
