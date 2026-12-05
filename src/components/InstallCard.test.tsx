import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import InstallCard from './InstallCard'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1'

beforeEach(() => {
  localStorage.clear()
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE)
})
afterEach(() => vi.restoreAllMocks())

test('iPhone card shows the steps, dismisses once and stays dismissed; force reopens it', async () => {
  const { unmount } = render(<InstallCard />)
  expect(screen.getByRole('heading', { name: 'Install on iPhone' })).toBeInTheDocument()
  expect(screen.getByText('This works only in Safari.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
  expect(screen.queryByRole('heading', { name: 'Install on iPhone' })).not.toBeInTheDocument()
  unmount()
  render(<InstallCard />)
  expect(screen.queryByRole('heading', { name: 'Install on iPhone' })).not.toBeInTheDocument()
  render(<InstallCard force />)
  expect(screen.getByRole('heading', { name: 'Install on iPhone' })).toBeInTheDocument()
})
