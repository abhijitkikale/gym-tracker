import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import type { ConnectOptions } from '../lib/scaleConnection'
import { ScaleError } from '../lib/scaleConnection'
import ScaleSheet from './ScaleSheet'

afterEach(() => vi.unstubAllGlobals())

function harness() {
  let opts!: ConnectOptions
  const disconnect = vi.fn()
  const connect = vi.fn(async (o: ConnectOptions) => {
    opts = o
    return { disconnect }
  })
  return { connect, disconnect, opts: () => opts }
}

const supported = () => vi.stubGlobal('navigator', { bluetooth: {} })

test('unsupported browser explains the options and offers no connect button', () => {
  vi.stubGlobal('navigator', {})
  render(<ScaleSheet unit="kg" onSave={async () => {}} onClose={() => {}} />)
  expect(screen.getByRole('alert')).toHaveTextContent(/Chrome on Android/)
  expect(screen.getByRole('alert')).toHaveTextContent(/Bluefy/)
  expect(screen.queryByRole('button', { name: 'Connect to scale' })).toBeNull()
})

test('Save is disabled until a stable reading, shows live weight in the profile unit, then saves kg', async () => {
  supported()
  const h = harness()
  const onSave = vi.fn(async () => {})
  const onClose = vi.fn()
  render(<ScaleSheet unit="lb" onSave={onSave} onClose={onClose} connect={h.connect} />)
  const save = screen.getByRole('button', { name: 'Save' })
  expect(save).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: 'Connect to scale' }))
  expect(await screen.findByText(/Step on the scale/)).toBeInTheDocument()
  expect(h.connect).toHaveBeenCalledWith(expect.objectContaining({ acceptAll: false }))

  act(() => h.opts().onReading({ kg: 85.2, stable: false }))
  expect(screen.getByLabelText('Live weight')).toHaveTextContent('187.8 lb')
  expect(save).toBeDisabled()

  act(() => h.opts().onReading({ kg: 85.2, stable: true }))
  expect(screen.getByLabelText('Stable indicator')).toHaveTextContent('Stable')
  expect(save).toBeEnabled()
  expect(onSave).not.toHaveBeenCalled() // never auto-saves
  await userEvent.click(save)
  expect(onSave).toHaveBeenCalledWith(85.2)
  expect(onClose).toHaveBeenCalled()
})

test('"Pick another scale" connects with acceptAll', async () => {
  supported()
  const h = harness()
  render(<ScaleSheet unit="kg" onSave={async () => {}} onClose={() => {}} connect={h.connect} />)
  await userEvent.click(screen.getByRole('button', { name: 'Pick another scale' }))
  expect(h.connect).toHaveBeenCalledWith(expect.objectContaining({ acceptAll: true }))
})

test('failure and permission errors show messages and allow retry', async () => {
  supported()
  const connect = vi
    .fn()
    .mockRejectedValueOnce(new ScaleError('denied', 'x'))
    .mockRejectedValueOnce(new ScaleError('failed', 'x'))
    .mockResolvedValueOnce({ disconnect: vi.fn() })
  render(<ScaleSheet unit="kg" onSave={async () => {}} onClose={() => {}} connect={connect} />)
  await userEvent.click(screen.getByRole('button', { name: 'Connect to scale' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(/permission was denied/)
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(/Could not connect/)
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText(/Step on the scale/)).toBeInTheDocument()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('disconnects the scale on unmount', async () => {
  supported()
  const h = harness()
  const { unmount } = render(<ScaleSheet unit="kg" onSave={async () => {}} onClose={() => {}} connect={h.connect} />)
  await userEvent.click(screen.getByRole('button', { name: 'Connect to scale' }))
  await screen.findByText(/Step on the scale/)
  unmount()
  expect(h.disconnect).toHaveBeenCalledTimes(1)
})

test('an out-of-range reading shows a message and never enables Save', async () => {
  supported()
  const h = harness()
  render(<ScaleSheet unit="kg" onSave={async () => {}} onClose={() => {}} connect={h.connect} />)
  await userEvent.click(screen.getByRole('button', { name: 'Connect to scale' }))
  await screen.findByText(/Step on the scale/)
  act(() => h.opts().onReading({ kg: 655, stable: true }))
  expect(screen.getByRole('alert')).toHaveTextContent('That reading looks wrong. Step off and on again.')
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  act(() => h.opts().onReading({ kg: 80, stable: true }))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
})
