export interface RepCounterOpts {
  target: number
  secondsPerRep: number
  onTick(n: number): void
  onDone(): void
}

export interface RepCounter {
  start(): void
  pause(): void
  reset(): void
  setSpeed(s: number): void
  state(): { n: number; running: boolean }
}

export const MIN_SPEED = 1
export const MAX_SPEED = 5

const clampSpeed = (s: number) => (Number.isFinite(s) ? Math.min(MAX_SPEED, Math.max(MIN_SPEED, s)) : MIN_SPEED)

/** Counts reps on a timer; a speed change applies from the next scheduled rep. */
export function createRepCounter(opts: RepCounterOpts): RepCounter {
  let speed = clampSpeed(opts.secondsPerRep)
  let n = 0
  let running = false
  let timer: ReturnType<typeof setTimeout> | undefined

  const clear = () => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
  }

  const schedule = () => {
    timer = setTimeout(() => {
      timer = undefined
      n += 1
      opts.onTick(n)
      if (n >= opts.target) {
        running = false
        opts.onDone()
      } else {
        schedule()
      }
    }, speed * 1000)
  }

  return {
    start() {
      if (running || n >= opts.target) return
      running = true
      schedule()
    },
    pause() {
      running = false
      clear()
    },
    reset() {
      running = false
      clear()
      n = 0
    },
    setSpeed(s) {
      speed = clampSpeed(s)
    },
    state: () => ({ n, running }),
  }
}

/** Counts down once per second: emits seconds..0, then calls onDone. */
export function createRestTimer(
  seconds: number,
  onTick: (left: number) => void,
  onDone: () => void,
): { start(): void; stop(): void } {
  let timer: ReturnType<typeof setInterval> | undefined
  const stop = () => {
    if (timer !== undefined) clearInterval(timer)
    timer = undefined
  }
  return {
    start() {
      stop()
      let left = seconds
      onTick(left)
      timer = setInterval(() => {
        left -= 1
        onTick(left)
        if (left <= 0) {
          stop()
          onDone()
        }
      }, 1000)
    },
    stop,
  }
}
