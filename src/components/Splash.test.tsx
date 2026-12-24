import 'fake-indexeddb/auto'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { GymDb, newId } from '../db/db'

const fresh = () => render(<App splash db={new GymDb(`t-${newId()}`)} />)

test('splash renders first and hides the backup reminder', async () => {
  fresh()
  expect(screen.getByTestId('splash')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tap to start' })).toBeInTheDocument()
  await new Promise((r) => setTimeout(r, 300))
  expect(screen.queryByRole('dialog', { name: 'Backup reminder' })).not.toBeInTheDocument()
})

test('tapping anywhere enters the app on the Today tab', async () => {
  localStorage.setItem('gym.firstSeen', String(Date.now() - 5 * 86_400_000))
  fresh()
  await userEvent.click(screen.getByTestId('splash'))
  await waitFor(() => expect(screen.queryByTestId('splash')).not.toBeInTheDocument())
  expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-current', 'page')
  expect(await screen.findByRole('dialog', { name: 'Backup reminder' })).toBeInTheDocument()
})

test('Enter key enters the app', async () => {
  fresh()
  await userEvent.keyboard('{Enter}')
  await waitFor(() => expect(screen.queryByTestId('splash')).not.toBeInTheDocument())
})

test('Space on the focused button enters once and does not return on tab switch', async () => {
  fresh()
  expect(screen.getByRole('button', { name: 'Tap to start' })).toHaveFocus()
  await userEvent.keyboard(' ')
  await waitFor(() => expect(screen.queryByTestId('splash')).not.toBeInTheDocument())
  await userEvent.click(screen.getByRole('button', { name: 'Health' }))
  expect(screen.queryByTestId('splash')).not.toBeInTheDocument()
})

test('App skips the splash by default', () => {
  render(<App db={new GymDb(`t-${newId()}`)} />)
  expect(screen.queryByTestId('splash')).not.toBeInTheDocument()
})
