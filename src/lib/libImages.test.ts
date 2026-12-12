import { describe, expect, it } from 'vitest'
import { libImageUrls } from './libImages'

describe('libImageUrls', () => {
  it('gives two pictures for a known exercise', () => {
    const u = libImageUrls('lib:3-4-sit-up')
    expect(u).toHaveLength(2)
    expect(u[0]).toMatch(/3_4_Sit-Up\/0\.jpg$/)
  })
  it('gives none for unknown or missing ids', () => {
    expect(libImageUrls('lib:nope')).toEqual([])
    expect(libImageUrls(undefined)).toEqual([])
  })
})
