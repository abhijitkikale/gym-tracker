import { statSync } from 'node:fs'
import { MUSCLE_GROUPS } from '../db/types'
import library from './library.json'
import { CARDIO_LIBRARY } from './cardioLibrary'
import type { LibraryExercise } from './libraryTypes'

const lib = library as LibraryExercise[]

test('library has at least 700 exercises', () => {
  expect(lib.length).toBeGreaterThanOrEqual(700)
})

test('every libId is unique and starts with lib:', () => {
  const ids = [...lib, ...CARDIO_LIBRARY].map((e) => e.libId)
  expect(new Set(ids).size).toBe(ids.length)
  expect(ids.every((id) => id.startsWith('lib:'))).toBe(true)
})

test('every entry has a name, a known group and at least one step', () => {
  for (const e of [...lib, ...CARDIO_LIBRARY]) {
    expect(e.name.trim()).not.toBe('')
    expect(MUSCLE_GROUPS).toContain(e.group)
    expect(e.steps.length).toBeGreaterThan(0)
  }
})

test('no entry contains an image path or http url', () => {
  const text = JSON.stringify(lib)
  expect(text).not.toMatch(/https?:\/\//)
  expect(text).not.toMatch(/\.(jpg|jpeg|png|gif|webp)\b/i)
})

test('file is under 1.5 MB', () => {
  expect(statSync('src/data/library.json').size).toBeLessThan(1_500_000)
})

test('cardio library includes walk and run', () => {
  const names = CARDIO_LIBRARY.map((e) => e.name)
  expect(names).toContain('Walk')
  expect(names).toContain('Run')
})
