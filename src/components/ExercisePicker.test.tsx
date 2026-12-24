import 'fake-indexeddb/auto'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, it } from 'vitest'
import ExercisePicker from './ExercisePicker'
import { openDb } from '../db/db'
import type { GymDb } from '../db/db'
import { loadLibrary } from '../lib/library'

function Host({ lib, db }: { lib: Awaited<ReturnType<typeof loadLibrary>>; db: GymDb }) {
  const [type, setType] = useState('')
  const [picked, setPicked] = useState('')
  return (
    <>
      <ExercisePicker db={db} lib={lib} mode="one" dayType={type} onDayType={setType} isPicked={(e) => e.libId === picked} onPick={(e) => setPicked(e.libId)} onCreated={() => {}} />
      <p data-testid="picked">{picked}</p>
    </>
  )
}

it('type, then parts, then choose one; the library search and duplicate hint work too', async () => {
  const lib = await loadLibrary()
  const db = openDb(`t-picker-${Date.now()}`)
  render(<Host lib={lib} db={db} />)
  expect(screen.queryByText('Upper chest')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Push' }))
  expect(screen.getByText('Upper chest')).toBeInTheDocument()
  const first = screen.getAllByRole('checkbox')[0]
  fireEvent.click(first)
  expect(screen.getByTestId('picked').textContent).toMatch(/^lib:/)
  expect((first as HTMLInputElement).checked).toBe(true)
  // adding your own warns when it is already in the library
  await userEvent.click(screen.getByRole('button', { name: /Add your own exercise/ }))
  await userEvent.type(screen.getByLabelText('Exercise name'), 'barbell bench press')
  expect(screen.getAllByRole('button', { name: /^Use / }).length).toBeGreaterThan(0)
})

test('typing shows matches in a dropdown list without Add or Choose wording, with a plain explanation and links', async () => {
  const { render: r, screen: s } = await import('@testing-library/react')
  const { default: ue } = await import('@testing-library/user-event')
  const { loadLibrary } = await import('../lib/library')
  const { default: Picker } = await import('./ExercisePicker')
  const { openDb } = await import('../db/db')
  const lib = await loadLibrary()
  r(<Picker db={openDb(`t-pk-${Date.now()}`)} lib={lib} mode="many" isPicked={() => false} onPick={() => {}} onCreated={() => {}} />)
  await ue.type(s.getByLabelText('Find an exercise'), 'bench press')
  const list = await s.findByRole('list', { name: 'Matching exercises' })
  expect(list.textContent).not.toMatch(/\bAdd\b|\bChoose\b/)
  await ue.click(s.getAllByRole('button', { name: /^What is .*\?$/ })[0])
  expect(s.getByRole('link', { name: 'YouTube' })).toBeInTheDocument()
  expect(s.queryByRole('link', { name: 'MuscleWiki' })).not.toBeInTheDocument()
  expect(s.getByRole('note').textContent).toMatch(/Works /)
})

it('lets the person save their own YouTube link from the ? panel, and rejects other addresses', async () => {
  const lib = await loadLibrary()
  const db = openDb(`t-own-${Date.now()}`)
  render(<ExercisePicker db={db} lib={lib} mode="many" isPicked={() => false} onPick={() => {}} onCreated={() => {}} />)
  await userEvent.type(screen.getByLabelText('Find an exercise'), 'barbell deadlift')
  await userEvent.click((await screen.findAllByRole('button', { name: /^What is .*\?$/ }))[0])
  expect(screen.getByRole('link', { name: 'YouTube' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'MuscleWiki' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Add video' }))
  const box = screen.getByLabelText(/^Your YouTube link for /)
  await userEvent.type(box, 'https://example.com/x')
  await userEvent.click(screen.getByRole('button', { name: 'Save link' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(/YouTube link/)
  await userEvent.clear(box)
  await userEvent.type(box, 'https://youtu.be/abc123DEF45')
  await userEvent.click(screen.getByRole('button', { name: 'Save link' }))
  expect(await screen.findByRole('link', { name: 'My video' })).toHaveAttribute('href', 'https://youtu.be/abc123DEF45')
  expect((await db.exercises.toArray()).some((x) => x.videoUrl === 'https://youtu.be/abc123DEF45')).toBe(true)
})

it('has a Cardio chip that lists burpees and other heart-rate exercises', async () => {
  const lib = await loadLibrary()
  const db = openDb(`t-cardio-${Date.now()}`)
  render(<ExercisePicker db={db} lib={lib} mode="many" dayType="" onDayType={() => {}} isPicked={() => false} onPick={() => {}} onCreated={() => {}} />)
  expect(screen.getByRole('button', { name: 'Cardio' })).toBeInTheDocument()
  const { rerender } = render(<ExercisePicker db={db} lib={lib} mode="many" dayType="cardio" onDayType={() => {}} isPicked={() => false} onPick={() => {}} onCreated={() => {}} />)
  expect((await screen.findAllByRole('checkbox', { name: 'Tick Burpees' })).length).toBeGreaterThan(0)
  rerender(<span />)
})
