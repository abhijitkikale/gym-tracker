import { expect, it } from 'vitest'
import { loadLibrary } from './library'
import { suggestByPart } from './dayParts'

it('push day suggests exercises for different parts of the chest', async () => {
  const lib = await loadLibrary()
  const s = suggestByPart('push', lib, new Set())
  const labels = s.map((x) => x.label)
  expect(labels).toEqual(expect.arrayContaining(['Upper chest', 'Lower chest', 'Side shoulders', 'Rear shoulders']))
  const ids = s.flatMap((x) => x.items.map((e) => e.libId))
  expect(new Set(ids).size).toBe(ids.length)
  expect(s.find((x) => x.label === 'Upper chest')!.items.every((e) => /incline/i.test(e.name))).toBe(true)
})
it('gives nothing for a full body day', async () => {
  expect(suggestByPart('full', await loadLibrary(), new Set())).toEqual([])
})
