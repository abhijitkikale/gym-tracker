import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import InstallChooser, { guessPhone, installAsked } from './InstallChooser'

test('guesses the phone from the browser', () => {
  expect(guessPhone('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe('iphone')
  expect(guessPhone('Mozilla/5.0 (Linux; Android 14; SM-S921B) Chrome/120')).toBe('android')
  expect(guessPhone('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBeNull()
})

test('on an unknown device it asks which phone, shows steps and remembers the answer', async () => {
  localStorage.clear()
  const onClose = vi.fn()
  render(<InstallChooser onClose={onClose} />)
  await userEvent.click(screen.getByRole('button', { name: 'iPhone' }))
  await userEvent.click(screen.getByRole('button', { name: 'Add to home screen' }))
  expect(screen.getByText(/Add to Home Screen/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Done, continue' }))
  expect(onClose).toHaveBeenCalled()
  expect(installAsked()).toBe(true)
})

test('continue in the browser skips installing', async () => {
  localStorage.clear()
  const onClose = vi.fn()
  render(<InstallChooser onClose={onClose} />)
  await userEvent.click(screen.getByRole('button', { name: 'Android' }))
  await userEvent.click(screen.getByRole('button', { name: 'Continue in the browser' }))
  expect(onClose).toHaveBeenCalled()
})
