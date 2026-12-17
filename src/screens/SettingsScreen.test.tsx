import 'fake-indexeddb/auto'
import { vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { exportAll } from '../db/backup'
import { GymDb, newId } from '../db/db'
import { getActiveProfile, updateProfile } from '../db/profileRepo'
import SettingsScreen from './SettingsScreen'

async function setup(patch: Parameters<typeof updateProfile>[1] = {}, onRestored = vi.fn()) {
  const db = new GymDb(`t-${newId()}`)
  await getActiveProfile(db)
  const profile = await updateProfile(db, patch)
  render(<SettingsScreen db={db} profile={profile} onBack={() => {}} onRestored={onRestored} />)
  return { db, profile, onRestored }
}

const stored = async (db: GymDb) => (await getActiveProfile(db))

test('saves units, goals and tolerance; empty goal clears', async () => {
  const { db } = await setup({ goals: { kcal: 2000 } })
  await userEvent.selectOptions(screen.getByLabelText('Weight unit'), 'lb')
  await userEvent.selectOptions(screen.getByLabelText('Sugar unit'), 'mmol')
  await userEvent.clear(screen.getByLabelText('Goal tolerance (cm)'))
  await userEvent.type(screen.getByLabelText('Goal tolerance (cm)'), '2')
  await userEvent.clear(screen.getByLabelText('Daily calories goal'))
  await userEvent.type(screen.getByLabelText('Daily steps goal'), '8000')
  await userEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  await waitFor(async () => expect((await stored(db)).weightUnit).toBe('lb'))
  const p = await stored(db)
  expect(p.sugarUnit).toBe('mmol')
  expect(p.toleranceCm).toBe(2)
  expect(p.goals).toEqual({ steps: 8000 })
})

test('height is shown in and saved from the length unit', async () => {
  const { db } = await setup({ heightCm: 177.8, lengthUnit: 'in' })
  expect(screen.getByLabelText('Height')).toHaveValue('70')
  await userEvent.clear(screen.getByLabelText('Height'))
  await userEvent.type(screen.getByLabelText('Height'), '71')
  await userEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  await waitFor(async () => expect((await stored(db)).heightCm).toBeCloseTo(180.34, 6))
})

test('invalid input shows an inline error and saves nothing', async () => {
  const { db } = await setup()
  await userEvent.clear(screen.getByLabelText('Goal tolerance (cm)'))
  await userEvent.type(screen.getByLabelText('Goal tolerance (cm)'), '-3')
  await userEvent.selectOptions(screen.getByLabelText('Weight unit'), 'lb')
  await userEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  const p = await stored(db)
  expect(p.weightUnit).toBe('kg')
  expect(p.toleranceCm).toBe(1)
})

test('only range differences from defaults are saved and reset works', async () => {
  const { db } = await setup()
  await userEvent.clear(screen.getByLabelText('fasting max'))
  await userEvent.type(screen.getByLabelText('fasting max'), '110')
  await userEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  await waitFor(async () => expect((await stored(db)).ranges).toEqual({ fasting: { min: 70, max: 110 } }))
  await userEvent.click(screen.getByRole('button', { name: 'Reset fasting to default' }))
  expect(screen.getByLabelText('fasting max')).toHaveValue('99')
  await userEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  await waitFor(async () => expect((await stored(db)).ranges).toEqual({}))
})

test('export downloads a .json file and records lastBackupAt', async () => {
  const { db } = await setup()
  const create = vi.fn(() => 'blob:x')
  const revoke = vi.fn()
  Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke })
  let name = ''
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    name = this.download
  })
  await userEvent.click(screen.getByRole('button', { name: 'Back up now' }))
  await screen.findByText(/Downloads folder as gym-backup-/)
  expect((await stored(db)).lastBackupAt).toBeTruthy()
  expect(name).toMatch(/^gym-backup-\d{4}-\d{2}-\d{2}\.json$/)
  expect(create).toHaveBeenCalledTimes(1)
  click.mockRestore()
})

test('restore asks for confirmation before replacing data', async () => {
  const { db, onRestored } = await setup()
  const other = new GymDb(`t-${newId()}`)
  await getActiveProfile(other)
  const file = new File([JSON.stringify(await exportAll(other))], 'b.json', { type: 'application/json' })
  const before = (await stored(db)).id
  await userEvent.upload(screen.getByLabelText('Restore backup'), file)
  expect(await screen.findByText('Replace all data on this phone with this backup? This cannot be undone.')).toBeInTheDocument()
  expect(await db.profiles.count()).toBe(1)
  expect((await stored(db)).id).toBe(before)
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onRestored).not.toHaveBeenCalled()
  expect((await stored(db)).id).toBe(before)

  await userEvent.upload(screen.getByLabelText('Restore backup'), file)
  await userEvent.click(await screen.findByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(onRestored).toHaveBeenCalled())
  expect((await stored(db)).id).not.toBe(before)
})

test('a bad backup file shows an inline alert and keeps data', async () => {
  const { db, onRestored } = await setup()
  const before = (await stored(db)).id
  await userEvent.upload(screen.getByLabelText('Restore backup'), new File(['not json'], 'b.json'))
  expect(await screen.findByRole('alert')).toHaveTextContent(/not valid JSON/)
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(onRestored).not.toHaveBeenCalled()
  expect((await stored(db)).id).toBe(before)
})

test('counting voice defaults to Auto and persists a stored choice', async () => {
  const { db } = await setup({ voiceName: 'Some Voice' })
  const sel = screen.getByLabelText('Counting voice')
  expect(sel).toHaveValue('Some Voice')
  await userEvent.selectOptions(sel, 'auto')
  await userEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  await waitFor(async () => expect((await stored(db)).voiceName).toBeUndefined())
})

test('sample data asks first, then reports added and removed counts', async () => {
  const { db } = await setup()
  await userEvent.click(screen.getByRole('button', { name: 'Load sample data' }))
  expect(screen.getByRole('alertdialog')).toHaveTextContent('practice entries')
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(await db.food.count()).toBe(0)
  await userEvent.click(screen.getByRole('button', { name: 'Load sample data' }))
  await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  expect(await screen.findByText(/^Added \d+ sample entries$/)).toBeInTheDocument()
  expect(await db.food.count()).toBeGreaterThan(0)
  await userEvent.click(screen.getByRole('button', { name: 'Remove sample data' }))
  expect(screen.getByRole('alertdialog')).toHaveTextContent('not deleted')
  await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  expect(await screen.findByText(/^Removed \d+ sample entries$/)).toBeInTheDocument()
  expect(await db.food.count()).toBe(0)
})

test('walk alert and keep-running toggles: alerts default on, experiment default off, both saved', async () => {
  const { db } = await setup()
  expect(screen.getByRole('checkbox', { name: 'Walk alerts' })).toBeChecked()
  const exp = screen.getByRole('checkbox', { name: /Keep walk running when screen is off \(experimental\)/ })
  expect(exp).not.toBeChecked()
  expect(screen.getByText('May use more battery and does not work on every phone.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Walk alerts' }))
  await userEvent.click(exp)
  await userEvent.click(screen.getByRole('button', { name: 'Save settings' }))
  await waitFor(async () => expect((await stored(db)).walkAlerts).toBe(false))
  expect((await stored(db)).walkKeepRunning).toBe(true)
})
