import { useEffect, useRef, useState } from 'react'
import { MAX_KG, MIN_KG, type QnReading } from '../lib/qnScale'
import { connectScale, isScaleSupported, type ConnectOptions, type ScaleSession } from '../lib/scaleConnection'
import { kgToDisplay, type WeightUnit } from '../lib/units'

type Phase = 'idle' | 'connecting' | 'waiting' | 'error'

interface Props {
  unit: WeightUnit
  onSave: (kg: number) => Promise<void>
  onClose: () => void
  /** Injectable for tests. */
  connect?: (o: ConnectOptions) => Promise<ScaleSession>
}

export default function ScaleSheet({ unit, onSave, onClose, connect = connectScale }: Props) {
  const supported = isScaleSupported()
  const [phase, setPhase] = useState<Phase>('idle')
  const [error, setError] = useState('')
  const [reading, setReading] = useState<QnReading | null>(null)
  const [stableKg, setStableKg] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const session = useRef<ScaleSession | null>(null)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      session.current?.disconnect()
      session.current = null
    }
  }, [])

  const start = async (acceptAll: boolean) => {
    session.current?.disconnect()
    session.current = null
    setError('')
    setReading(null)
    setStableKg(null)
    setPhase('connecting')
    try {
      const s = await connect({
        acceptAll,
        onReading: (r) => {
          if (!alive.current) return
          const ok = Number.isFinite(r.kg) && r.kg >= MIN_KG && r.kg <= MAX_KG
          if (!ok) {
            setReading(null)
            setStableKg(null)
            setError('That reading looks wrong. Step off and on again.')
            return
          }
          setError('')
          setReading(r)
          if (r.stable) setStableKg(r.kg)
          else setStableKg(null)
        },
        onDisconnect: () => {
          if (alive.current) setPhase((p) => (p === 'waiting' ? 'idle' : p))
        },
      })
      if (!alive.current) {
        s.disconnect()
        return
      }
      session.current = s
      setPhase('waiting')
    } catch (e) {
      if (!alive.current) return
      const code = (e as { code?: string }).code
      setPhase('error')
      setError(
        code === 'cancelled'
          ? 'No scale was chosen. Step on the scale to wake it, then try again.'
          : code === 'denied'
            ? 'Bluetooth permission was denied. Allow Bluetooth for this site in the browser settings, then try again.'
            : 'Could not connect to the scale. Step on it to wake it up, then try again.',
      )
    }
  }

  const save = async () => {
    if (stableKg === null || saving) return
    setSaving(true)
    try {
      await onSave(stableKg)
      onClose()
    } catch {
      if (alive.current) {
        setSaving(false)
        setError('Could not save. Check the value.')
      }
    }
  }

  const shown = reading ? `${kgToDisplay(reading.kg, unit)} ${unit}` : `-- ${unit}`
  const status =
    stableKg !== null
      ? 'Stable reading. Tap Save to keep it.'
      : phase === 'connecting'
        ? 'Connecting...'
        : phase === 'waiting'
          ? 'Connected. Step on the scale and stand still.'
          : phase === 'idle' && reading
            ? 'Disconnected.'
            : 'Not connected'

  return (
    <div role="dialog" aria-label="Weigh with scale" className="body-sheet">
      <div className="sheet-head">
        <h2>Weigh with scale</h2>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
      {!supported ? (
        <p role="alert" className="error">
          This browser does not support Bluetooth scales. Chrome on Android works. iPhone Safari does not support Web
          Bluetooth: use the free Bluefy browser, or type the weight instead.
        </p>
      ) : (
        <>
          <p aria-label="Scale status">{status}</p>
          <p className="scale-weight" aria-label="Live weight" style={{ fontSize: '2.5rem', margin: '8px 0' }}>
            {shown}
          </p>
          <p aria-label="Stable indicator">{stableKg !== null ? 'Stable' : reading ? 'Measuring...' : ''}</p>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          {(phase === 'idle' || phase === 'error') && (
            <>
              <button type="button" onClick={() => start(false)}>
                {phase === 'error' || reading ? 'Try again' : 'Connect to scale'}
              </button>{' '}
              <button type="button" onClick={() => start(true)}>
                Pick another scale
              </button>{' '}
            </>
          )}
          <button type="button" disabled={stableKg === null || saving} onClick={save}>
            Save
          </button>
        </>
      )}
    </div>
  )
}
