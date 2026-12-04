import { render } from '@testing-library/react'
import LineChart from './LineChart'

test('handles 0, 1 and many points', () => {
  const { container, rerender } = render(<LineChart points={[]} />)
  expect(container.querySelector('svg')).toBeInTheDocument()
  expect(container.querySelector('polyline')).toBeNull()
  rerender(<LineChart points={[{ date: '2026-01-01', value: 0 }]} />)
  expect(container.querySelectorAll('circle')).toHaveLength(1)
  rerender(
    <LineChart
      points={[
        { date: '2026-01-01', value: 5 },
        { date: '2026-01-02', value: 5 },
        { date: '2026-01-03', value: 7 },
      ]}
    />,
  )
  expect(container.querySelector('polyline')).toBeInTheDocument()
  expect(container.innerHTML).not.toContain('NaN')
})

test('goal line, custom label and date labels', () => {
  const { container, getByRole } = render(
    <LineChart label="Weight chart" goal={10} showDates points={[{ date: '2026-01-01', value: 5 }, { date: '2026-01-09', value: 7 }]} />,
  )
  expect(getByRole('img', { name: 'Weight chart' })).toBeInTheDocument()
  expect(container.querySelector('[data-testid="goal-line"]')).toBeInTheDocument()
  expect(container.textContent).toContain('2026-01-09')
  expect(container.innerHTML).not.toContain('NaN')
})
