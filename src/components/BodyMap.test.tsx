import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import BodyMap from './BodyMap'

describe('BodyMap', () => {
  it('picks a muscle from the list and clears on a second tap', () => {
    const onPick = vi.fn()
    const { rerender } = render(<BodyMap selected="" onPick={onPick} />)
    fireEvent.click(screen.getByRole('button', { name: 'Chest' }))
    expect(onPick).toHaveBeenCalledWith('chest')
    rerender(<BodyMap selected="chest" onPick={onPick} />)
    fireEvent.click(screen.getByRole('button', { name: 'Chest' }))
    expect(onPick).toHaveBeenLastCalledWith('')
  })
  it('picks a muscle by tapping the drawing', () => {
    const onPick = vi.fn()
    const { container } = render(<BodyMap selected="" onPick={onPick} />)
    const part = container.querySelector('polygon[points]')
    expect(part).not.toBeNull()
    fireEvent.click(part!)
    expect(onPick).toHaveBeenCalled()
  })
})
