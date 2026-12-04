import 'fake-indexeddb/auto'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GymDb, newId } from '../db/db'
import { addHealth, addPeriod, listHealth, listPeriods } from '../db/healthRepo'
import { getActiveProfile, updateProfile } from '../db/profileRepo'
import { toDateKey } from '../lib/dateKey'
import HealthScreen from './HealthScreen'

async function setup(patch: Parameters<typeof updateProfile>[1] = {}) {
  const db = new GymDb(`t-${newId()}`)
  await getActiveProfile(db)
  const profile = await updateProfile(db, patch)
  return { db, profile, view: () => <HealthScreen db={db} profile={profile} /> }
}
const card = (name: string) => screen.findByRole('region', { name })

test('shows note and latest value with range indicator', async () => {
  const { db, profile, view } = await setup()
  await addHealth(db, profile.id, 'sugarFasting', '2026-01-01', { mgdl: 90 })
  await addHealth(db, profile.id, 'sugarFasting', '2026-02-01', { mgdl: 120 })
  render(view())
  expect(screen.getByText('Guide only, not medical advice.')).toBeInTheDocument()
  const c = await card('Fasting sugar')
  const latest = await within(c).findByTestId('latest')
  expect(latest).toHaveTextContent('120 mg/dL')
  expect(latest).toHaveAttribute('data-status', 'out')
})

test('mmol display and entry convert to mg/dL', async () => {
  const { db, profile, view } = await setup({ sugarUnit: 'mmol' })
  await addHealth(db, profile.id, 'sugarFasting', '2026-01-01', { mgdl: 99 })
  render(view())
  const c = await card('Fasting sugar')
  expect(await within(c).findByTestId('latest')).toHaveTextContent('5.5 mmol/L')
  await userEvent.type(within(c).getByLabelText('Fasting sugar value'), '6')
  await userEvent.click(within(c).getByRole('button', { name: 'Add Fasting sugar' }))
  await within(c).findAllByText(/6 mmol\/L/)
  const rows = await listHealth(db, profile.id, 'sugarFasting')
  expect(rows.map((r) => r.values.mgdl).sort((a, b) => a - b)).toEqual([99, 108.1])
})

test('editing an unchanged mmol value does not rewrite it', async () => {
  const { db, profile, view } = await setup({ sugarUnit: 'mmol' })
  await addHealth(db, profile.id, 'sugarFasting', '2026-01-01', { mgdl: 99 })
  render(view())
  const c = await card('Fasting sugar')
  await userEvent.click(await within(c).findByRole('button', { name: 'Edit Fasting sugar 2026-01-01' }))
  await userEvent.click(within(c).getByRole('button', { name: 'Save Fasting sugar 2026-01-01' }))
  expect((await listHealth(db, profile.id, 'sugarFasting'))[0].values).toEqual({ mgdl: 99 })
})

test('add defaults date to today; invalid input saves nothing', async () => {
  const { db, profile, view } = await setup()
  render(view())
  const c = await card('HbA1c')
  expect(within(c).getByLabelText('HbA1c date')).toHaveValue(toDateKey(new Date()))
  await userEvent.type(within(c).getByLabelText('HbA1c value'), '-3')
  await userEvent.click(within(c).getByRole('button', { name: 'Add HbA1c' }))
  expect(await within(c).findByRole('alert')).toBeInTheDocument()
  expect(await listHealth(db, profile.id, 'hba1c')).toHaveLength(0)
  await userEvent.clear(within(c).getByLabelText('HbA1c value'))
  await userEvent.type(within(c).getByLabelText('HbA1c value'), '5.4')
  await userEvent.click(within(c).getByRole('button', { name: 'Add HbA1c' }))
  expect(await within(c).findByTestId('latest')).toHaveTextContent('5.4')
  expect(within(c).queryByRole('alert')).toBeNull()
})

test('bp rejects diastolic >= systolic and colours each metric', async () => {
  const { db, profile, view } = await setup()
  await addHealth(db, profile.id, 'bp', '2026-01-01', { systolic: 140, diastolic: 80, pulse: 70 })
  render(view())
  const c = await card('Blood pressure')
  expect(await within(c).findByTestId('latest-systolic')).toHaveAttribute('data-status', 'out')
  expect(within(c).getByTestId('latest-diastolic')).toHaveAttribute('data-status', 'in')
  await userEvent.type(within(c).getByLabelText('Blood pressure systolic'), '100')
  await userEvent.type(within(c).getByLabelText('Blood pressure diastolic'), '100')
  await userEvent.type(within(c).getByLabelText('Blood pressure pulse'), '70')
  await userEvent.click(within(c).getByRole('button', { name: 'Add Blood pressure' }))
  expect(await within(c).findByRole('alert')).toBeInTheDocument()
  expect(await listHealth(db, profile.id, 'bp')).toHaveLength(1)
})

test('custom profile ranges are used', async () => {
  const { db, profile, view } = await setup({ ranges: { hba1c: { max: 6.5, maxExclusive: true } } })
  await addHealth(db, profile.id, 'hba1c', '2026-01-01', { percent: 6 })
  render(view())
  const c = await card('HbA1c')
  expect(await within(c).findByTestId('latest')).toHaveAttribute('data-status', 'in')
})

test('cholesterol: partial entry saved', async () => {
  const { db, profile, view } = await setup()
  render(view())
  const c = await card('Cholesterol')
  await userEvent.type(within(c).getByLabelText('Cholesterol HDL'), '35')
  await userEvent.click(within(c).getByRole('button', { name: 'Add Cholesterol' }))
  expect(await within(c).findByTestId('latest-hdl')).toHaveAttribute('data-status', 'out')
  expect((await listHealth(db, profile.id, 'chol'))[0].values).toEqual({ hdl: 35 })
})

test('edit and delete a history row with confirmation', async () => {
  const { db, profile, view } = await setup()
  await addHealth(db, profile.id, 'hba1c', '2026-01-01', { percent: 5 })
  render(view())
  const c = await card('HbA1c')
  await userEvent.click(await within(c).findByRole('button', { name: 'Edit HbA1c 2026-01-01' }))
  const input = within(c).getByLabelText('Edit HbA1c value')
  await userEvent.clear(input)
  await userEvent.type(input, '5.9')
  await userEvent.click(within(c).getByRole('button', { name: 'Save HbA1c 2026-01-01' }))
  await within(c).findAllByText(/5\.9/)
  expect((await listHealth(db, profile.id, 'hba1c'))[0].values).toEqual({ percent: 5.9 })
  await userEvent.click(within(c).getByRole('button', { name: 'Delete HbA1c 2026-01-01' }))
  await userEvent.click(within(c).getByRole('button', { name: 'No' }))
  expect(await listHealth(db, profile.id, 'hba1c')).toHaveLength(1)
  await userEvent.click(within(c).getByRole('button', { name: 'Delete HbA1c 2026-01-01' }))
  await userEvent.click(within(c).getByRole('button', { name: 'Yes' }))
  await within(c).findByText('No readings yet')
  expect(await listHealth(db, profile.id, 'hba1c')).toHaveLength(0)
})

test('an ongoing period can be given an end date', async () => {
  const f = await setup({ sex: 'female' })
  await addPeriod(f.db, f.profile.id, '2026-03-01')
  render(f.view())
  const c = await card('Period')
  expect(await within(c).findByText(/ongoing/)).toBeInTheDocument()
  await userEvent.click(within(c).getByRole('button', { name: 'Edit period 2026-03-01' }))
  fireEvent.change(within(c).getByLabelText('Edit period end'), { target: { value: '2026-03-05' } })
  await userEvent.click(within(c).getByRole('button', { name: 'Save' }))
  await within(c).findByText(/2026-03-01 to 2026-03-05/)
  expect((await listPeriods(f.db, f.profile.id))[0].endDate).toBe('2026-03-05')
})

test('period section only for female', async () => {
  const f = await setup({ sex: 'female' })
  await addPeriod(f.db, f.profile.id, '2026-01-01', '2026-01-05')
  const { unmount } = render(f.view())
  const c = await card('Period')
  expect(await within(c).findByText(/2026-01-01/)).toBeInTheDocument()
  await userEvent.type(within(c).getByLabelText('Period start'), '2026-02-01')
  await userEvent.click(within(c).getByRole('button', { name: 'Add period' }))
  await within(c).findByText(/2026-02-01/)
  expect(await listPeriods(f.db, f.profile.id)).toHaveLength(2)
  await userEvent.click(within(c).getByRole('button', { name: 'Delete period 2026-02-01' }))
  await userEvent.click(within(c).getByRole('button', { name: 'Yes' }))
  await within(c).findByText(/2026-01-01/)
  expect(await listPeriods(f.db, f.profile.id)).toHaveLength(1)
  unmount()
  const m = await setup({ sex: 'male' })
  render(m.view())
  await screen.findByRole('region', { name: 'HbA1c' })
  expect(screen.queryByRole('region', { name: 'Period' })).toBeNull()
})
