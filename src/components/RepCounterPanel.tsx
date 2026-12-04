import { useEffect, useRef, useState } from 'react'
import { createRepCounter, createRestTimer, type RepCounter } from '../lib/repCounter'
import { loadVoices, speak } from '../voice/speech'

const MIN_TARGET = 1
const MAX_TARGET = 50
const RING_R = 54
const RING_C = 2 * Math.PI * RING_R
const REST_PRESETS = [30, 60, 90]

interface Props {
  onSaveSet(reps: number): void | boolean | Promise<void | boolean>
  voiceName?: string
  voiceLang?: string
}

/** Short beep via Web Audio; silent no-op when unavailable. */
function beep() {
  try {
    const Ctor = (globalThis as unknown as { AudioContext?: new () => AudioContext }).AudioContext
    if (!Ctor) return
    const ctx = new Ctor()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = 880
    gain.gain.value = 0.2
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.3)
    setTimeout(() => {
      void ctx.close?.()
    }, 500)
  } catch {
    // ignore: sound is best-effort
  }
}

function formatLeft(s: number): string {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function RepCounterPanel({ onSaveSet, voiceName, voiceLang }: Props) {
  const [target, setTarget] = useState(10)
  const [speed, setSpeed] = useState(2)
  const [loud, setLoud] = useState(true)
  const [n, setN] = useState(0)
  const [running, setRunning] = useState(false)
  const [done, setDone] = useState(false)
  const [restLeft, setRestLeft] = useState<number | null>(null)
  const [restDone, setRestDone] = useState(false)

  const voiceRef = useRef({ voiceName, voiceLang })
  voiceRef.current = { voiceName, voiceLang }
  useEffect(() => {
    void loadVoices()
  }, [])
  const loudRef = useRef(loud)
  loudRef.current = loud
  const speedRef = useRef(speed)
  speedRef.current = speed
  const counterRef = useRef<RepCounter | null>(null)
  const restRef = useRef<{ start(): void; stop(): void } | null>(null)

  function build(t: number): RepCounter {
    return createRepCounter({
      target: t,
      secondsPerRep: speedRef.current,
      onTick: (count) => {
        setN(count)
        if (loudRef.current) {
          const { voiceLang: l, voiceName: n } = voiceRef.current
          if (l === undefined && n === undefined) speak(String(count))
          else speak(String(count), l, n)
        }
      },
      onDone: () => {
        setRunning(false)
        setDone(true)
      },
    })
  }

  useEffect(() => {
    counterRef.current = build(target)
    return () => {
      counterRef.current?.pause()
      counterRef.current = null
      restRef.current?.stop()
      restRef.current = null
    }
    // built once per mount; target changes rebuild via changeTarget
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function changeTarget(next: number) {
    const t = Math.min(MAX_TARGET, Math.max(MIN_TARGET, next))
    if (t === target) return
    counterRef.current?.pause()
    counterRef.current = build(t)
    setTarget(t)
    setN(0)
    setRunning(false)
    setDone(false)
  }

  function changeSpeed(s: number) {
    setSpeed(s)
    counterRef.current?.setSpeed(s)
  }

  function start() {
    counterRef.current?.start()
    setRunning(counterRef.current?.state().running ?? false)
  }

  function pause() {
    counterRef.current?.pause()
    setRunning(false)
  }

  function reset() {
    counterRef.current?.reset()
    setN(0)
    setRunning(false)
    setDone(false)
  }

  async function saveSet() {
    if ((await onSaveSet(target)) === true) reset()
  }

  function startRest(seconds: number) {
    restRef.current?.stop()
    setRestDone(false)
    restRef.current = createRestTimer(
      seconds,
      (left) => setRestLeft(left),
      () => {
        setRestLeft(null)
        setRestDone(true)
        beep()
        navigator.vibrate?.([200, 100, 200])
      },
    )
    restRef.current.start()
  }

  function stopRest() {
    restRef.current?.stop()
    setRestLeft(null)
    setRestDone(false)
  }

  const progress = Math.min(1, n / target)

  return (
    <div className="card rep-panel">
      <h2>Rep counter</h2>
      <div className="rep-target">
        <span>Target:</span>{' '}
        <button type="button" aria-label="Decrease target" onClick={() => changeTarget(target - 1)}>-</button>
        <strong data-testid="rep-target">{target}</strong>
        <button type="button" aria-label="Increase target" onClick={() => changeTarget(target + 1)}>+</button>
      </div>
      <div className="rep-speed">
        <label htmlFor="rep-speed">Seconds per rep</label>
        <input
          id="rep-speed"
          type="range"
          min={1}
          max={5}
          step={0.5}
          value={speed}
          onChange={(e) => changeSpeed(Number(e.target.value))}
        />
        <span className="muted">{` ${speed}s`}</span>
      </div>
      <label>
        <input type="checkbox" checked={loud} onChange={(e) => setLoud(e.target.checked)} />
        Count out loud
      </label>

      <svg viewBox="0 0 120 120" width="200" height="200" className="rep-ring" role="img" aria-label={`${n} of ${target} reps`}>
        <defs>
          <linearGradient id="rep-ring-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--red)" />
            <stop offset="100%" stopColor="var(--blue)" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r={RING_R} fill="none" stroke="var(--border)" strokeWidth="8" />
        <circle
          cx="60"
          cy="60"
          r={RING_R}
          fill="none"
          stroke="url(#rep-ring-gradient)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={RING_C}
          strokeDashoffset={RING_C * (1 - progress)}
          transform="rotate(-90 60 60)"
        />
        <text
          data-testid="rep-count"
          x="60"
          y="60"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="40"
          fontWeight="700"
          fill="var(--text)"
        >
          {n}
        </text>
      </svg>

      <div className="rep-actions">
        {running ? (
          <button type="button" onClick={pause}>Pause</button>
        ) : (
          <button type="button" className="primary" onClick={start} disabled={done}>Start</button>
        )}
        <button type="button" onClick={reset}>Reset</button>
        {done && (
          <button type="button" className="primary" onClick={saveSet}>Save as set</button>
        )}
      </div>

      <h3>Rest</h3>
      <div className="rest-row">
        {REST_PRESETS.map((s) => (
          <button key={s} type="button" onClick={() => startRest(s)}>{String(s)}</button>
        ))}
        <button type="button" onClick={stopRest}>Stop</button>
      </div>
      {restLeft !== null && <p data-testid="rest-left">{formatLeft(restLeft)}</p>}
      {restDone && <p>Go!</p>}
    </div>
  )
}
