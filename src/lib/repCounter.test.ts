import { vi } from 'vitest'
import { createRepCounter, createRestTimer } from './repCounter'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function make(target = 3, secondsPerRep = 2) {
  const ticks: number[] = []
  const onDone = vi.fn()
  const c = createRepCounter({ target, secondsPerRep, onTick: (n) => ticks.push(n), onDone })
  return { c, ticks, onDone }
}

test('ticks 1,2,3 at 2s intervals then calls onDone once', () => {
  const { c, ticks, onDone } = make()
  c.start()
  vi.advanceTimersByTime(1999)
  expect(ticks).toEqual([])
  vi.advanceTimersByTime(1)
  expect(ticks).toEqual([1])
  vi.advanceTimersByTime(2000)
  expect(ticks).toEqual([1, 2])
  vi.advanceTimersByTime(2000)
  expect(ticks).toEqual([1, 2, 3])
  expect(onDone).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(10000)
  expect(ticks).toEqual([1, 2, 3])
  expect(onDone).toHaveBeenCalledTimes(1)
  expect(c.state()).toEqual({ n: 3, running: false })
})

test('pause stops ticks and start resumes', () => {
  const { c, ticks } = make()
  c.start()
  vi.advanceTimersByTime(2000)
  c.pause()
  expect(c.state()).toEqual({ n: 1, running: false })
  vi.advanceTimersByTime(10000)
  expect(ticks).toEqual([1])
  c.start()
  expect(c.state().running).toBe(true)
  vi.advanceTimersByTime(2000)
  expect(ticks).toEqual([1, 2])
})

test('reset returns n to 0 and stops', () => {
  const { c, ticks } = make()
  c.start()
  vi.advanceTimersByTime(4000)
  c.reset()
  expect(c.state()).toEqual({ n: 0, running: false })
  vi.advanceTimersByTime(10000)
  expect(ticks).toEqual([1, 2])
})

test('setSpeed clamps to 1..5', () => {
  const { c, ticks } = make(2, 2)
  c.setSpeed(0.2)
  c.start()
  vi.advanceTimersByTime(1000)
  expect(ticks).toEqual([1])
  c.reset()
  c.setSpeed(9)
  c.start()
  vi.advanceTimersByTime(4999)
  expect(ticks).toEqual([1])
  vi.advanceTimersByTime(1)
  expect(ticks).toEqual([1, 1])
})

test('setSpeed mid-run applies from the next rep', () => {
  const { c, ticks } = make(3, 2)
  c.start()
  vi.advanceTimersByTime(1000)
  c.setSpeed(4)
  vi.advanceTimersByTime(1000)
  expect(ticks).toEqual([1])
  vi.advanceTimersByTime(3999)
  expect(ticks).toEqual([1])
  vi.advanceTimersByTime(1)
  expect(ticks).toEqual([1, 2])
})

test('start while already running does not double up ticks', () => {
  const { c, ticks } = make()
  c.start()
  c.start()
  vi.advanceTimersByTime(2000)
  expect(ticks).toEqual([1])
})

test('rest timer from 3 emits 3,2,1,0 then done', () => {
  const left: number[] = []
  const done = vi.fn()
  const t = createRestTimer(3, (l) => left.push(l), done)
  t.start()
  expect(left).toEqual([3])
  vi.advanceTimersByTime(3000)
  expect(left).toEqual([3, 2, 1, 0])
  expect(done).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(5000)
  expect(left).toEqual([3, 2, 1, 0])
})

test('rest timer stop cancels without done', () => {
  const done = vi.fn()
  const left: number[] = []
  const t = createRestTimer(3, (l) => left.push(l), done)
  t.start()
  vi.advanceTimersByTime(1000)
  t.stop()
  vi.advanceTimersByTime(5000)
  expect(left).toEqual([3, 2])
  expect(done).not.toHaveBeenCalled()
})
