import { render, screen } from '@testing-library/react'
import Ring from './Ring'

test('without a goal shows the value only and no arc fill', () => {
  render(<Ring value={5} label="Water" unit="glasses" />)
  expect(screen.getByRole('img', { name: 'Water: 5 glasses' })).toBeInTheDocument()
  expect(screen.getByTestId('ring-arc')).toHaveAttribute('data-fraction', '0')
})

test('with a goal the arc is proportional and capped at full', () => {
  const { rerender } = render(<Ring value={1} goal={4} label="Water" unit="glasses" />)
  expect(screen.getByTestId('ring-arc')).toHaveAttribute('data-fraction', '0.25')
  expect(screen.getByRole('img', { name: 'Water: 1 of 4 glasses' })).toBeInTheDocument()
  rerender(<Ring value={9} goal={4} label="Water" unit="glasses" />)
  expect(screen.getByTestId('ring-arc')).toHaveAttribute('data-fraction', '1')
})

test('gradient ids are unique per instance', () => {
  const { container } = render(
    <>
      <Ring value={1} goal={2} label="A" unit="u" />
      <Ring value={1} goal={2} label="B" unit="u" />
    </>,
  )
  const ids = [...container.querySelectorAll('linearGradient')].map((g) => g.id)
  expect(ids).toHaveLength(2)
  expect(new Set(ids).size).toBe(2)
})
