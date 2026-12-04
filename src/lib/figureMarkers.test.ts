import { BODY_PARTS } from './bodyParts'
import { FIGURE_H, FIGURE_LABELS, FIGURE_MARKERS, FIGURE_W } from './figureMarkers'

describe.each(['male', 'female'] as const)('figure markers (%s)', (sex) => {
  test.each(BODY_PARTS.map((p) => p.key))('%s has coordinates inside the photo', (key) => {
    const m = FIGURE_MARKERS[sex][key]
    expect(m).toBeDefined()
    expect(m.x).toBeGreaterThanOrEqual(0)
    expect(m.x).toBeLessThanOrEqual(FIGURE_W)
    expect(m.y).toBeGreaterThanOrEqual(0)
    expect(m.y).toBeLessThanOrEqual(FIGURE_H)
  })

  test('has no extra parts', () => {
    expect(Object.keys(FIGURE_MARKERS[sex]).sort()).toEqual(BODY_PARTS.map((p) => p.key).sort())
  })
})

test('every part has a label slot, and chips on one side never overlap', () => {
  expect(Object.keys(FIGURE_LABELS).sort()).toEqual(BODY_PARTS.map((p) => p.key).sort())
  for (const side of ['left', 'right'] as const) {
    const ys = Object.values(FIGURE_LABELS)
      .filter((l) => l.side === side)
      .map((l) => l.y)
      .sort((a, b) => a - b)
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(100)
  }
})
