import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { GymDb, newId } from './db/db'
import { toDateKey } from './lib/dateKey'

test('renders four tabs and switches screens', async () => {
  render(<App db={new GymDb(`t-${newId()}`)} />)
  for (const name of ['Today', 'Calendar', 'Health', 'More']) {
    expect(screen.getByRole('button', { name })).toBeInTheDocument()
  }
  expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-current', 'page')
  await userEvent.click(screen.getByRole('button', { name: 'Health' }))
  expect(screen.getByRole('heading', { name: 'Health' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Health' })).toHaveAttribute('aria-current', 'page')
})

test('tapping a calendar date opens gym mode and keeps the Calendar tab highlighted', async () => {
  render(<App db={new GymDb(`t-${newId()}`)} />)
  await userEvent.click(screen.getByRole('button', { name: 'Calendar' }))
  await userEvent.click(await screen.findByTestId(`day-${toDateKey(new Date())}`))
  expect(await screen.findByTestId('rep-counter-slot')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Calendar' })).toHaveAttribute('aria-current', 'page')
})

test('More tab opens Body sizes and Back returns', async () => {
  render(<App db={new GymDb(`t-${newId()}`)} />)
  await userEvent.click(screen.getByRole('button', { name: 'More' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Body sizes' }))
  expect(await screen.findByRole('heading', { name: 'Body sizes' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(screen.getByRole('button', { name: 'Body sizes' })).toBeInTheDocument()
})

test('backup reminder shows when never backed up, Later hides it', async () => {
  render(<App db={new GymDb(`t-${newId()}`)} />)
  expect(await screen.findByRole('region', { name: 'Backup reminder' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Later' }))
  expect(screen.queryByRole('region', { name: 'Backup reminder' })).not.toBeInTheDocument()
})

test('Back up now opens Settings', async () => {
  render(<App db={new GymDb(`t-${newId()}`)} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Back up now' }))
  expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument()
})
