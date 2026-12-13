import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { GymDb, newId } from '../db/db'
import { addSet } from '../db/workoutRepo'
import CalendarScreen from './CalendarScreen'

test('calendar shows a dot on workout days and opens gym mode on tap', async () => {
  const db = new GymDb(`t-${newId()}`)
  await addSet(db, 'p', '2026-11-03', 'bench', 60, 10)
  const onOpenDate = vi.fn()
  render(<CalendarScreen db={db} profileId="p" today={new Date(2026, 10, 15)} onOpenDate={onOpenDate} />)
  expect(await screen.findByTestId('dot-2026-11-03')).toBeInTheDocument()
  expect(screen.queryByTestId('dot-2026-11-04')).toBeNull()
  expect(screen.getByTestId('day-2026-11-15')).toHaveAttribute('aria-current', 'date')
  await userEvent.click(screen.getByTestId('day-2026-11-03'))
  await userEvent.click(screen.getByRole('button', { name: 'Log workout for this day' }))
  expect(onOpenDate).toHaveBeenCalledWith('2026-11-03')
  await userEvent.click(screen.getByRole('button', { name: 'Next month' }))
  expect(screen.getByRole('heading', { name: 'December 2026' })).toBeInTheDocument()
  expect(screen.queryByTestId('dot-2026-11-03')).toBeNull()
})
