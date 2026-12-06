import { helpFor } from '../data/help'

export default function HelpSheet({ topic, onClose, onOpenGuide }: { topic: string; onClose: () => void; onOpenGuide?: () => void }) {
  const h = helpFor(topic)
  return (
    <div role="dialog" aria-modal="true" aria-label={`Help: ${h.title}`} className="card dialog help-sheet" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <h2>{h.title}</h2>
      <ul>
        {h.steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ul>
      <button type="button" className="primary" onClick={onClose} autoFocus>
        Close
      </button>{' '}
      {onOpenGuide && (
        <button type="button" onClick={onOpenGuide}>
          Open the full guide
        </button>
      )}
    </div>
  )
}
