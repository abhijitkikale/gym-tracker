import { render, screen } from '@testing-library/react'
import BarChart from './BarChart'

test('draws a bar per non-zero day and a goal line', () => {
  const { container } = render(
    <BarChart label="Calories chart" goal={2000} points={[{ date: '2026-01-01', value: 1500 }, { date: '2026-01-02', value: 0 }, { date: '2026-01-03', value: 2500 }]} />,
  )
  expect(screen.getByRole('img', { name: 'Calories chart' })).toBeInTheDocument()
  expect(container.querySelectorAll('[data-testid="bar"]')).toHaveLength(2)
  expect(container.querySelector('[data-testid="goal-line"]')).toBeInTheDocument()
  expect(container.innerHTML).not.toContain('NaN')
})

test('handles no points', () => {
  const { container } = render(<BarChart label="Empty" points={[]} />)
  expect(container.querySelector('svg')).toBeInTheDocument()
  expect(container.innerHTML).not.toContain('NaN')
})
