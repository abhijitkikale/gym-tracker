import { render } from '@testing-library/react'
import Logo from './Logo'

test('logo is a decorative inline svg with no external references', () => {
  const { container } = render(<Logo />)
  expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  expect(container.innerHTML).not.toMatch(/https?:/)
})
