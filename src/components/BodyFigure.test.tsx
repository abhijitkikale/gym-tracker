import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import BodyFigure, { figureImage, formatDiff } from './BodyFigure'

const items = [
  { key: 'waist' as const, latestCm: 90, goalCm: 88 },
  { key: 'neck' as const, latestCm: 38, goalCm: 38.2 },
  { key: 'arm_L' as const, latestCm: 35, goalCm: null },
]

test('selects the photo by sex', () => {
  expect(figureImage('male')).not.toBe(figureImage('female'))
  const { rerender } = render(<BodyFigure sex="male" unit="cm" toleranceCm={0.5} items={items} onSelect={() => {}} />)
  expect(screen.getByRole('img', { name: 'Male body figure' })).toHaveAttribute('src', figureImage('male'))
  rerender(<BodyFigure sex="female" unit="cm" toleranceCm={0.5} items={items} onSelect={() => {}} />)
  expect(screen.getByRole('img', { name: 'Female body figure' })).toHaveAttribute('src', figureImage('female'))
})

test('renders a labelled chip and a marker per part with goal status', async () => {
  const onSelect = vi.fn()
  const { container } = render(
    <BodyFigure sex="male" unit="cm" toleranceCm={0.5} items={items} onSelect={onSelect} />,
  )
  expect(container.querySelectorAll('.figure-mark')).toHaveLength(14)
  expect(container.querySelectorAll('.body-chip')).toHaveLength(14)
  const waist = screen.getByRole('button', { name: 'Waist 90 cm' })
  expect(waist).toHaveAttribute('data-status', 'outside')
  expect(screen.getByRole('button', { name: 'Neck 38 cm' })).toHaveAttribute('data-status', 'within')
  expect(screen.getByRole('button', { name: 'Left arm 35 cm' })).toHaveAttribute('data-status', 'none')
  expect(screen.getByRole('button', { name: 'Hip --' })).toBeInTheDocument()
  expect(container.querySelector('[data-part="waist"]')).toHaveAttribute('data-status', 'outside')
  await userEvent.click(waist)
  expect(onSelect).toHaveBeenCalledWith('waist')
})

test('formatDiff signs and rounds', () => {
  expect(formatDiff(2)).toBe('+2')
  expect(formatDiff(-0.34)).toBe('-0.3')
})

test('the back view shows the parts seen from behind and the front view returns', async () => {
  const { default: userEvent } = await import('@testing-library/user-event')
  render(<BodyFigure sex="male" unit="cm" toleranceCm={1} items={[]} onSelect={() => {}} />)
  expect(screen.getByRole('button', { name: /^Chest/ })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Show back view' }))
  expect(screen.getByRole('img', { name: 'Body figure, back' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Chest/ })).toBeNull()
  expect(screen.getByRole('button', { name: /^Hip/ })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Show front view' }))
  expect(screen.getByRole('button', { name: /^Chest/ })).toBeInTheDocument()
})
