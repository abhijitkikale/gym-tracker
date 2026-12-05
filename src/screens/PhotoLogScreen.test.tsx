import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GymDb, newId } from '../db/db'
import { addReading } from '../db/bodyRepo'
import { getActiveProfile } from '../db/profileRepo'
import PhotoLogScreen from './PhotoLogScreen'

test('picking a photo keeps only its name and date; weight is prefilled; edit and delete work', async () => {
  const db = new GymDb(`t-${newId()}`)
  const profile = await getActiveProfile(db)
  await addReading(db, profile.id, 'weight', '2026-01-01', 81.5)
  render(<PhotoLogScreen db={db} profile={profile} onBack={() => {}} />)
  await userEvent.click(screen.getByRole('button', { name: 'Add photo note' }))
  const file = new File(['pixels'], 'IMG_0042.jpg', { type: 'image/jpeg', lastModified: new Date(2026, 4, 3, 12).getTime() })
  await userEvent.upload(screen.getByTestId('photo-input'), file)
  expect(screen.getByLabelText('File name')).toHaveValue('IMG_0042.jpg')
  expect(screen.getByLabelText('Date')).toHaveValue('2026-05-03')
  expect(screen.getByLabelText(/^Weight/)).toHaveValue('81.5')
  await userEvent.selectOptions(screen.getByLabelText('Pose'), 'side')
  await userEvent.type(screen.getByLabelText('Note'), 'morning')
  await userEvent.click(screen.getByRole('button', { name: 'Save photo note' }))
  expect(await screen.findByText('IMG_0042.jpg')).toBeInTheDocument()
  expect(await db.photoNotes.toArray()).toEqual([
    expect.objectContaining({ fileName: 'IMG_0042.jpg', date: '2026-05-03', pose: 'side', weightKg: 81.5, note: 'morning' }),
  ])
  await userEvent.click(screen.getByRole('button', { name: 'Edit IMG_0042.jpg' }))
  await userEvent.clear(screen.getByLabelText('File name'))
  await userEvent.type(screen.getByLabelText('File name'), 'typed.jpg')
  await userEvent.click(screen.getByRole('button', { name: 'Save photo note' }))
  expect(await screen.findByText('typed.jpg')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Delete typed.jpg' }))
  expect(await screen.findByText('No photo notes yet')).toBeInTheDocument()
})
