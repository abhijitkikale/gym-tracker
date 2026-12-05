import { render, screen } from '@testing-library/react'
import AboutScreen from './AboutScreen'

test('shows the version and the privacy text', () => {
  render(<AboutScreen onBack={() => {}} />)
  expect(screen.getByRole('heading', { name: 'Gym Tracker' })).toBeInTheDocument()
  expect(screen.getByText(`Version ${__APP_VERSION__}`)).toBeInTheDocument()
  expect(__APP_VERSION__).toBe('1.0.0')
  expect(screen.getByRole('heading', { name: 'Your data stays on your phone' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Good to know' })).toBeInTheDocument()
  expect(screen.getAllByRole('listitem')).toHaveLength(6)
})
