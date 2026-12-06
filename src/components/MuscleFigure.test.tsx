import { render } from '@testing-library/react'
import MuscleFigure from './MuscleFigure'
import { bestView } from '../lib/muscles'

const roles = (c: HTMLElement) => [...c.querySelectorAll('[data-muscle]')].map((e) => `${e.getAttribute('data-muscle')}:${e.getAttribute('data-role')}`)

test('highlights the given muscles with the right role', () => {
  const { container } = render(<MuscleFigure primary={['chest']} secondary={['triceps', 'shoulders']} view="front" />)
  const r = roles(container)
  expect(r).toContain('chest:primary')
  expect(r).toContain('shoulders:secondary')
  expect(r).not.toContain('triceps:secondary') // triceps is drawn on the back view only
})

test('ignores unknown muscle names', () => {
  const { container } = render(<MuscleFigure primary={['pinky toe']} secondary={[]} view="front" />)
  expect(roles(container)).toEqual([])
})

test('both shows two figures and triceps appears on the back', () => {
  const { container } = render(<MuscleFigure primary={['triceps']} secondary={[]} view="both" />)
  expect(container.querySelectorAll('svg').length).toBe(2)
  expect(roles(container)).toContain('triceps:primary')
})

test('bestView picks the view that shows more muscles', () => {
  expect(bestView(['chest', 'biceps'])).toBe('front')
  expect(bestView(['lats', 'triceps', 'hamstrings'])).toBe('back')
  expect(bestView([])).toBe('front')
})
