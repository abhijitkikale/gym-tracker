import { act, fireEvent, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { speak } from '../voice/speech'
import RepCounterPanel from './RepCounterPanel'

vi.mock('../voice/speech', () => ({ speak: vi.fn(), loadVoices: vi.fn(() => Promise.resolve([])) }))

beforeEach(() => {
  vi.useFakeTimers()
  vi.mocked(speak).mockClear()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })

function setTarget(n: number) {
  for (let i = 0; i < n; i++) fireEvent.click(screen.getByRole('button', { name: 'Increase target' }))
}

test('counts out loud, shows progress and offers Save as set after finishing', () => {
  const onSaveSet = vi.fn()
  render(<RepCounterPanel onSaveSet={onSaveSet} />)
  // default target 10: bring it down to 2
  for (let i = 0; i < 8; i++) fireEvent.click(screen.getByRole('button', { name: 'Decrease target' }))
  expect(screen.getByTestId('rep-target')).toHaveTextContent('2')
  expect(screen.queryByRole('button', { name: 'Save as set' })).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Seconds per rep'), { target: { value: '1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Start' }))
  advance(1000)
  expect(screen.getByTestId('rep-count')).toHaveTextContent('1')
  expect(speak).toHaveBeenCalledWith('1')
  advance(1000)
  expect(screen.getByTestId('rep-count')).toHaveTextContent('2')
  expect(speak).toHaveBeenLastCalledWith('2')
  fireEvent.click(screen.getByRole('button', { name: 'Save as set' }))
  expect(onSaveSet).toHaveBeenCalledWith(2)
})

test('count out loud checkbox is on by default and can be turned off', () => {
  render(<RepCounterPanel onSaveSet={() => {}} />)
  const box = screen.getByLabelText('Count out loud')
  expect(box).toBeChecked()
  fireEvent.click(box)
  fireEvent.change(screen.getByLabelText('Seconds per rep'), { target: { value: '1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Start' }))
  advance(1000)
  expect(screen.getByTestId('rep-count')).toHaveTextContent('1')
  expect(speak).not.toHaveBeenCalled()
})

test('target is clamped between 1 and 50', () => {
  render(<RepCounterPanel onSaveSet={() => {}} />)
  for (let i = 0; i < 12; i++) fireEvent.click(screen.getByRole('button', { name: 'Decrease target' }))
  expect(screen.getByTestId('rep-target')).toHaveTextContent('1')
  setTarget(60)
  expect(screen.getByTestId('rep-target')).toHaveTextContent('50')
})

test('pause stops the count and Reset returns to 0', () => {
  render(<RepCounterPanel onSaveSet={() => {}} />)
  fireEvent.change(screen.getByLabelText('Seconds per rep'), { target: { value: '1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Start' }))
  advance(2000)
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
  advance(5000)
  expect(screen.getByTestId('rep-count')).toHaveTextContent('2')
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
  expect(screen.getByTestId('rep-count')).toHaveTextContent('0')
})

test('changing the target while running resets the count to 0', () => {
  render(<RepCounterPanel onSaveSet={() => {}} />)
  fireEvent.change(screen.getByLabelText('Seconds per rep'), { target: { value: '1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Start' }))
  advance(2000)
  fireEvent.click(screen.getByRole('button', { name: 'Increase target' }))
  expect(screen.getByTestId('rep-count')).toHaveTextContent('0')
  expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
  advance(5000)
  expect(screen.getByTestId('rep-count')).toHaveTextContent('0')
})

test('changing the target after finishing resets and hides Save as set', () => {
  render(<RepCounterPanel onSaveSet={() => {}} />)
  for (let i = 0; i < 9; i++) fireEvent.click(screen.getByRole('button', { name: 'Decrease target' }))
  fireEvent.change(screen.getByLabelText('Seconds per rep'), { target: { value: '1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Start' }))
  advance(1000)
  expect(screen.getByRole('button', { name: 'Save as set' })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Increase target' }))
  expect(screen.getByTestId('rep-count')).toHaveTextContent('0')
  expect(screen.queryByRole('button', { name: 'Save as set' })).not.toBeInTheDocument()
})

test('rest timer counts down m:ss, beeps, vibrates and shows Go!', () => {
  const vibrate = vi.fn()
  const start = vi.fn()
  const osc = { connect: vi.fn(), start, stop: vi.fn(), frequency: { value: 0 }, type: '' }
  const gain = { connect: vi.fn(), gain: { value: 0 } }
  class FakeCtx {
    destination = {}
    currentTime = 0
    createOscillator() { return osc }
    createGain() { return gain }
    close() { return Promise.resolve() }
  }
  vi.stubGlobal('AudioContext', FakeCtx)
  vi.stubGlobal('navigator', { vibrate })
  render(<RepCounterPanel onSaveSet={() => {}} />)
  fireEvent.click(screen.getByRole('button', { name: '30' }))
  expect(screen.getByTestId('rest-left')).toHaveTextContent('0:30')
  advance(1000)
  expect(screen.getByTestId('rest-left')).toHaveTextContent('0:29')
  advance(29000)
  expect(screen.getByText('Go!')).toBeInTheDocument()
  expect(vibrate).toHaveBeenCalledWith([200, 100, 200])
  expect(start).toHaveBeenCalled()
})

test('rest timer 90 shows 1:30 and Stop clears it', () => {
  render(<RepCounterPanel onSaveSet={() => {}} />)
  fireEvent.click(screen.getByRole('button', { name: '90' }))
  expect(screen.getByTestId('rest-left')).toHaveTextContent('1:30')
  fireEvent.click(screen.getByRole('button', { name: 'Stop' }))
  expect(screen.queryByTestId('rest-left')).not.toBeInTheDocument()
})

test('rest finishing without AudioContext or vibrate does not throw', () => {
  vi.stubGlobal('navigator', {})
  render(<RepCounterPanel onSaveSet={() => {}} />)
  fireEvent.click(screen.getByRole('button', { name: '30' }))
  advance(30000)
  expect(screen.getByText('Go!')).toBeInTheDocument()
})

test('unmounting clears running timers without updating state', () => {
  const err = vi.spyOn(console, 'error').mockImplementation(() => {})
  const { unmount } = render(<RepCounterPanel onSaveSet={() => {}} />)
  fireEvent.change(screen.getByLabelText('Seconds per rep'), { target: { value: '1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Start' }))
  fireEvent.click(screen.getByRole('button', { name: '30' }))
  unmount()
  expect(vi.getTimerCount()).toBe(0)
  advance(60000)
  expect(err).not.toHaveBeenCalled()
  err.mockRestore()
})
