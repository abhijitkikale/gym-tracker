import { render, screen } from '@testing-library/react'
import PlateCalculator from './PlateCalculator'

test('shows plates per side for the typed weight', () => {
  render(<PlateCalculator unit="kg" weightText="100" />)
  expect(screen.getByText(/Each side: 25 \+ 15/)).toBeInTheDocument()
})

test('prompts when empty and warns below the bar', () => {
  const { rerender } = render(<PlateCalculator unit="kg" weightText="" />)
  expect(screen.getByText(/Type a weight above/)).toBeInTheDocument()
  rerender(<PlateCalculator unit="kg" weightText="10" />)
  expect(screen.getByText(/lighter than the 20 kg bar/)).toBeInTheDocument()
})
