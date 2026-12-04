import { render } from '@testing-library/react'
import { DAILY_TILES } from '../assets/photos'
import { dayOfYear, photoOfDay, PhotoHead, PhotoSlice } from './Photo'

test('dayOfYear counts from 1 on January 1st', () => {
  expect(dayOfYear(new Date(2026, 0, 1))).toBe(1)
  expect(dayOfYear(new Date(2026, 11, 31))).toBe(365)
  expect(dayOfYear(new Date(2028, 11, 31))).toBe(366)
})

test('photoOfDay changes every day and cycles through all ten tiles', () => {
  expect(DAILY_TILES).toHaveLength(10)
  const seen = new Set<string>()
  for (let i = 0; i < 10; i++) seen.add(photoOfDay(new Date(2026, 5, 1 + i)))
  expect(seen.size).toBe(10)
  expect(photoOfDay(new Date(2026, 5, 1))).not.toBe(photoOfDay(new Date(2026, 5, 2)))
  expect(photoOfDay(new Date(2026, 5, 1))).toBe(photoOfDay(new Date(2026, 5, 11)))
})

test('slice is a lazy, decorative image hidden from assistive tech', () => {
  const { container } = render(<PhotoSlice src="x.webp" />)
  const img = container.querySelector('img')!
  expect(img).toHaveAttribute('alt', '')
  expect(img).toHaveAttribute('aria-hidden', 'true')
  expect(img).toHaveAttribute('loading', 'lazy')
  expect(img).toHaveAttribute('decoding', 'async')
})

test('photo head keeps its title as real content', () => {
  const { getByRole } = render(<PhotoHead src="x.webp"><h1>Progress</h1></PhotoHead>)
  expect(getByRole('heading', { name: 'Progress' })).toBeInTheDocument()
})
