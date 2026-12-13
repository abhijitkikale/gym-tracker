import { render, screen } from '@testing-library/react'
import Logo from './Logo'

test('logo is the supplied FITVYN image, bundled with the app (no external address)', () => {
  const { container } = render(<Logo size={40} />)
  expect(screen.getByRole('img', { name: 'FITVYN logo' })).toHaveAttribute('width', '40')
  expect(container.innerHTML).not.toMatch(/https?:/)
})
