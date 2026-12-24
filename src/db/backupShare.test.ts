import 'fake-indexeddb/auto'
import { afterEach, expect, test, vi } from 'vitest'
import { shareBackup } from './backup'
import { GymDb, newId } from './db'

afterEach(() => vi.restoreAllMocks())

test('when the phone refuses to share, the backup is downloaded instead; the shared file is a .txt', async () => {
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() })
  const share = vi.fn(async (_: ShareData) => {
    throw new DOMException('Permission denied', 'NotAllowedError')
  })
  Object.assign(navigator, { share, canShare: () => true })
  const r = await shareBackup(new GymDb(`t-${newId()}`))
  expect(share.mock.calls[0][0].files![0].name).toMatch(/\.txt$/)
  expect(r).toMatchObject({ method: 'download' })
  expect(r.fileName).toMatch(/\.json$/)
  expect(click).toHaveBeenCalled()
  Object.assign(navigator, { share: undefined, canShare: undefined })
})
