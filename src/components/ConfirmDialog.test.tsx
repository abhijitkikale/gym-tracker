import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import ConfirmDialog from './ConfirmDialog'

test('focuses cancel, confirms, cancels and Escape cancels', async () => {
  const onConfirm = vi.fn()
  const onCancel = vi.fn()
  render(<ConfirmDialog message="Sure?" onConfirm={onConfirm} onCancel={onCancel} />)
  expect(screen.getByRole('alertdialog')).toHaveTextContent('Sure?')
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  await userEvent.keyboard('{Escape}')
  expect(onCancel).toHaveBeenCalledTimes(1)
  await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  expect(onConfirm).toHaveBeenCalledTimes(1)
})
