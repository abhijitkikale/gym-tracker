import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, it } from 'vitest'
import RoutineItemsEditor from './RoutineItemsEditor'
import type { GymDb } from '../db/db'
import type { RoutineItem } from '../db/types'
import { loadLibrary } from '../lib/library'

function Host({ lib }: { lib: Awaited<ReturnType<typeof loadLibrary>> }) {
  const [items, setItems] = useState<RoutineItem[]>([])
  return <RoutineItemsEditor db={{} as GymDb} items={items} onChange={setItems} lib={lib} />
}

it('picks a body part and adds one of its exercises', async () => {
  const lib = await loadLibrary()
  render(<Host lib={lib} />)
  fireEvent.click(screen.getByRole('button', { name: 'Biceps' }))
  const first = screen.getAllByRole('button', { name: /^Add / })[0]
  const name = first.getAttribute('aria-label')!.replace('Add ', '')
  fireEvent.click(first)
  expect(screen.getByText(name, { selector: 'strong' })).toBeTruthy()
  expect(lib.find((e) => e.name === name)!.primary).toContain('biceps')
})

it('lists the day type exercises on top and ticking one adds it', async () => {
  const lib = await loadLibrary()
  function Push() {
    const [items, setItems] = useState<RoutineItem[]>([])
    return <RoutineItemsEditor db={{} as GymDb} items={items} onChange={setItems} dayType="push" lib={lib} />
  }
  render(<Push />)
  const boxes = screen.getAllByRole('checkbox')
  expect(boxes.length).toBeGreaterThan(5)
  fireEvent.click(boxes[0])
  expect((boxes[0] as HTMLInputElement).checked).toBe(true)
  fireEvent.click(boxes[0])
  expect((boxes[0] as HTMLInputElement).checked).toBe(false)
})

import userEvent from '@testing-library/user-event'
it('a number can be cleared and retyped, and warm-up and drop set can be switched on', async () => {
  const lib = await loadLibrary()
  function H() {
    const [items, setItems] = useState<RoutineItem[]>([{ libId: lib[0].libId, name: 'Thing', sets: 3, repsMin: 8, repsMax: 12 }])
    return <RoutineItemsEditor db={{} as GymDb} items={items} onChange={setItems} lib={lib} />
  }
  render(<H />)
  const sets = screen.getAllByLabelText('Sets for Thing').find((e) => e.tagName === 'INPUT') as HTMLInputElement
  await userEvent.clear(sets)
  await userEvent.type(sets, '4')
  expect(sets.value).toBe('4')
  await userEvent.click(screen.getByLabelText(/Warm-up set first/))
  await userEvent.click(screen.getByLabelText(/Drop set at the end/))
  expect(screen.getByLabelText(/Warm-up set first/)).toBeChecked()
  expect(screen.getByLabelText(/Drop set at the end/)).toBeChecked()
})
