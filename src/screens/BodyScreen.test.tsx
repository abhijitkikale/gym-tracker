import 'fake-indexeddb/auto'
import { vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addReading, getGoal, listReadings, setGoal } from '../db/bodyRepo'
import { GymDb, newId } from '../db/db'
import { getActiveProfile, updateProfile } from '../db/profileRepo'
import { toDateKey } from '../lib/dateKey'
import BodyScreen from './BodyScreen'

async function setup(patch: Parameters<typeof updateProfile>[1] = {}) {
  const db = new GymDb(`t-${newId()}`)
  await getActiveProfile(db)
  const profile = await updateProfile(db, patch)
  const view = () => <BodyScreen db={db} profile={profile} onBack={() => {}} />
  return { db, profile, view }
}

test('chip shows size, difference and colour', async () => {
  const { db, profile, view } = await setup()
  await addReading(db, profile.id, 'chest', '2026-01-01', 101.5)
  await setGoal(db, profile.id, 'chest', 100)
  await addReading(db, profile.id, 'waist', '2026-01-01', 90)
  await setGoal(db, profile.id, 'waist', 80)
  await addReading(db, profile.id, 'neck', '2026-01-01', 38)
  render(view())
  const chest = await screen.findByRole('button', { name: 'Chest 101.5 cm' })
  expect(chest).toHaveTextContent('+1.5')
  expect(chest).toHaveAttribute('data-status', 'outside')
  const waist = screen.getByRole('button', { name: 'Waist 90 cm' })
  expect(waist).toHaveTextContent('+10')
  expect(waist).toHaveAttribute('data-status', 'outside')
  const neck = screen.getByRole('button', { name: 'Neck 38 cm' })
  expect(neck).toHaveAttribute('data-status', 'none')
  expect(neck).not.toHaveTextContent('+')
  expect(screen.getByRole('button', { name: 'Hip --' })).toHaveAttribute('data-status', 'none')
})

test('negative difference shown and within tolerance is within', async () => {
  const { db, profile, view } = await setup()
  await addReading(db, profile.id, 'chest', '2026-01-01', 98.5)
  await setGoal(db, profile.id, 'chest', 100)
  await addReading(db, profile.id, 'hip', '2026-01-01', 99.5)
  await setGoal(db, profile.id, 'hip', 100)
  render(view())
  const chest = await screen.findByRole('button', { name: 'Chest 98.5 cm' })
  expect(chest).toHaveAttribute('data-status', 'outside')
  expect(chest).toHaveTextContent('-1.5')
  const hip = screen.getByRole('button', { name: 'Hip 99.5 cm' })
  expect(hip).toHaveAttribute('data-status', 'within')
  expect(hip).toHaveTextContent('-0.5')
})

test('after deleting the last reading the chip shows "--" and no difference', async () => {
  const { db, profile, view } = await setup()
  await addReading(db, profile.id, 'chest', '2026-01-01', 102)
  await setGoal(db, profile.id, 'chest', 100)
  render(view())
  await userEvent.click(await screen.findByRole('button', { name: 'Chest 102 cm' }))
  const sheet = await screen.findByRole('dialog', { name: 'Chest history' })
  await userEvent.click(within(sheet).getByRole('button', { name: 'Delete reading 2026-01-01' }))
  await userEvent.click(within(sheet).getByRole('button', { name: 'Yes' }))
  await within(sheet).findByText('No readings yet')
  await userEvent.click(within(sheet).getByRole('button', { name: 'Close' }))
  const chip = await screen.findByRole('button', { name: 'Chest --' })
  expect(chip).not.toHaveTextContent('+')
  expect(chip).not.toHaveTextContent('-2')
  expect(chip).toHaveAttribute('data-status', 'none')
  expect(await listReadings(db, profile.id, 'chest')).toHaveLength(0)
})

test('switching to inches shows converted values while the database value stays in cm', async () => {
  const { db, profile, view } = await setup({ lengthUnit: 'in' })
  await addReading(db, profile.id, 'chest', '2026-01-01', 101.6)
  render(view())
  expect(await screen.findByRole('button', { name: 'Chest 40 in' })).toBeInTheDocument()
  expect((await listReadings(db, profile.id, 'chest'))[0].value).toBe(101.6)
})

test('add reading validates and stores converted cm', async () => {
  const { db, profile, view } = await setup({ lengthUnit: 'in' })
  render(view())
  await userEvent.click(await screen.findByRole('button', { name: 'Chest --' }))
  const sheet = await screen.findByRole('dialog', { name: 'Chest history' })
  await userEvent.type(within(sheet).getByLabelText('Value'), 'abc')
  await userEvent.click(within(sheet).getByRole('button', { name: 'Add reading' }))
  expect(within(sheet).getByRole('alert')).toBeInTheDocument()
  expect(await listReadings(db, profile.id, 'chest')).toHaveLength(0)
  await userEvent.clear(within(sheet).getByLabelText('Value'))
  await userEvent.type(within(sheet).getByLabelText('Value'), '40')
  await userEvent.click(within(sheet).getByRole('button', { name: 'Add reading' }))
  await within(sheet).findByText(toDateKey(new Date()))
  const rows = await listReadings(db, profile.id, 'chest')
  expect(rows).toHaveLength(1)
  expect(rows[0].value).toBe(101.6)
  expect(rows[0].date).toBe(toDateKey(new Date()))
})

test('editing unchanged value does not write back a rounded display value', async () => {
  const { db, profile, view } = await setup({ lengthUnit: 'in' })
  await addReading(db, profile.id, 'chest', '2026-01-01', 101.7)
  render(view())
  await userEvent.click(await screen.findByRole('button', { name: 'Chest 40 in' }))
  const sheet = await screen.findByRole('dialog', { name: 'Chest history' })
  await userEvent.click(within(sheet).getByRole('button', { name: 'Edit reading 2026-01-01' }))
  await userEvent.click(within(sheet).getByRole('button', { name: 'Save reading' }))
  expect((await listReadings(db, profile.id, 'chest'))[0].value).toBe(101.7)
  await userEvent.click(within(sheet).getByRole('button', { name: 'Edit reading 2026-01-01' }))
  const input = within(sheet).getByLabelText('Edit value')
  await userEvent.clear(input)
  await userEvent.type(input, '41')
  await userEvent.click(within(sheet).getByRole('button', { name: 'Save reading' }))
  await vi.waitFor(async () => expect((await listReadings(db, profile.id, 'chest'))[0].value).toBeCloseTo(104.14, 6))
})

test('goal can be set and cleared in cm', async () => {
  const { db, profile, view } = await setup({ lengthUnit: 'in' })
  await addReading(db, profile.id, 'waist', '2026-01-01', 90)
  render(view())
  await userEvent.click(await screen.findByRole('button', { name: /^Waist/ }))
  const sheet = await screen.findByRole('dialog', { name: 'Waist history' })
  await userEvent.type(within(sheet).getByLabelText('Goal'), '30')
  await userEvent.click(within(sheet).getByRole('button', { name: 'Save goal' }))
  await vi.waitFor(async () => expect(await getGoal(db, profile.id, 'waist')).toBe(76.2))
  await userEvent.clear(within(sheet).getByLabelText('Goal'))
  await userEvent.click(within(sheet).getByRole('button', { name: 'Save goal' }))
  await vi.waitFor(async () => expect(await getGoal(db, profile.id, 'waist')).toBeNull())
})

test('saving an unchanged goal does not rewrite it', async () => {
  const { db, profile, view } = await setup({ lengthUnit: 'in' })
  await addReading(db, profile.id, 'waist', '2026-01-01', 90)
  await setGoal(db, profile.id, 'waist', 100)
  render(view())
  await userEvent.click(await screen.findByRole('button', { name: /^Waist/ }))
  const sheet = await screen.findByRole('dialog', { name: 'Waist history' })
  await vi.waitFor(() => expect(within(sheet).getByLabelText('Goal')).toHaveValue('39.4'))
  await userEvent.click(within(sheet).getByRole('button', { name: 'Save goal' }))
  expect(await getGoal(db, profile.id, 'waist')).toBe(100)
})

test('weight card uses weight unit and body fat percent', async () => {
  const { db, profile, view } = await setup({ weightUnit: 'lb' })
  await addReading(db, profile.id, 'weight', '2026-01-01', 45.4)
  await addReading(db, profile.id, 'bodyFat', '2026-01-01', 20)
  render(view())
  expect(await screen.findByRole('button', { name: 'Weight 100.1 lb' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Body fat 20 %' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Lean muscle --' })).toBeInTheDocument()
})

test('female profile renders the female figure', async () => {
  const { view } = await setup({ sex: 'female' })
  render(view())
  expect(await screen.findByRole('img', { name: 'Female body figure' })).toBeInTheDocument()
})

test('Weigh with scale opens the sheet; typing a weight still works without Bluetooth', async () => {
  vi.stubGlobal('navigator', {})
  const { db, profile, view } = await setup()
  render(view())
  await userEvent.click(await screen.findByRole('button', { name: 'Weigh with scale' }))
  const sheet = await screen.findByRole('dialog', { name: 'Weigh with scale' })
  expect(within(sheet).getByRole('alert')).toHaveTextContent(/Bluefy/)
  await userEvent.click(within(sheet).getByRole('button', { name: 'Close' }))
  await userEvent.click(screen.getByRole('button', { name: 'Weight --' }))
  const hist = await screen.findByRole('dialog', { name: 'Weight history' })
  await userEvent.type(within(hist).getByLabelText('Value'), '80.5')
  await userEvent.click(within(hist).getByRole('button', { name: 'Add reading' }))
  expect((await listReadings(db, profile.id, 'weight'))[0].value).toBe(80.5)
  vi.unstubAllGlobals()
})

test('scale reading is saved as kg only after tapping Save', async () => {
  const notify = new EventTarget() as EventTarget & { value?: DataView; startNotifications: () => Promise<void> }
  notify.startNotifications = async () => {}
  const dev = Object.assign(new EventTarget(), {
    gatt: {
      connected: false,
      connect: async () => ({
        getPrimaryService: async () => ({ getCharacteristic: async (id: number) => (id === 0xfff1 ? notify : {}) }),
      }),
      disconnect: () => {},
    },
  })
  vi.stubGlobal('navigator', { bluetooth: { requestDevice: async () => dev } })
  const { db, profile, view } = await setup({ weightUnit: 'lb' })
  render(view())
  await userEvent.click(await screen.findByRole('button', { name: 'Weigh with scale' }))
  const sheet = await screen.findByRole('dialog', { name: 'Weigh with scale' })
  await userEvent.click(within(sheet).getByRole('button', { name: 'Connect to scale' }))
  await within(sheet).findByText(/Step on the scale/)
  notify.value = new DataView(new Uint8Array([0x10, 0x0a, 0x05, 0x21, 0x48, 0x01]).buffer)
  notify.dispatchEvent(new Event('characteristicvaluechanged'))
  expect(await listReadings(db, profile.id, 'weight')).toHaveLength(0)
  await userEvent.click(within(sheet).getByRole('button', { name: 'Save' }))
  const rows = await listReadings(db, profile.id, 'weight')
  expect(rows).toHaveLength(1)
  expect(rows[0].value).toBeCloseTo(85.2, 5)
  expect(await screen.findByRole('button', { name: 'Weight 187.8 lb' })).toBeInTheDocument()
  vi.unstubAllGlobals()
})

test("scale reading updates today's weight instead of adding a second one", async () => {
  const notify = new EventTarget() as EventTarget & { value?: DataView; startNotifications: () => Promise<void> }
  notify.startNotifications = async () => {}
  const dev = Object.assign(new EventTarget(), {
    gatt: {
      connected: false,
      connect: async () => ({
        getPrimaryService: async () => ({ getCharacteristic: async (id: number) => (id === 0xfff1 ? notify : {}) }),
      }),
      disconnect: () => {},
    },
  })
  vi.stubGlobal('navigator', { bluetooth: { requestDevice: async () => dev } })
  const { db, profile, view } = await setup({ weightUnit: 'lb' })
  await addReading(db, profile.id, 'weight', toDateKey(new Date()), 90)
  render(view())
  await userEvent.click(await screen.findByRole('button', { name: 'Weigh with scale' }))
  const sheet = await screen.findByRole('dialog', { name: 'Weigh with scale' })
  await userEvent.click(within(sheet).getByRole('button', { name: 'Connect to scale' }))
  await within(sheet).findByText(/Step on the scale/)
  notify.value = new DataView(new Uint8Array([0x10, 0x0a, 0x05, 0x21, 0x48, 0x01]).buffer)
  notify.dispatchEvent(new Event('characteristicvaluechanged'))
  expect((await listReadings(db, profile.id, 'weight'))[0].value).toBe(90)
  await userEvent.click(within(sheet).getByRole('button', { name: 'Save' }))
  const rows = await listReadings(db, profile.id, 'weight')
  expect(rows).toHaveLength(1) // still one reading for today
  expect(rows[0].value).toBeCloseTo(85.2, 5)
  expect(await screen.findByRole('button', { name: 'Weight 187.8 lb' })).toBeInTheDocument()
  vi.unstubAllGlobals()
})
