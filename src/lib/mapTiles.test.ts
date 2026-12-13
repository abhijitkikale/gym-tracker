import { boundsCentre, fitZoom, mapView, metresPerPixel, toWorld } from './mapTiles'

test('known place lands on the expected tile', () => {
  // Greenwich observatory is just west of the prime meridian: the last tile column before 65536 at zoom 17
  const w = toWorld([51.4779, -0.0015], 17)
  expect(Math.floor(w.x / 256)).toBe(65535)
  expect(metresPerPixel(0, 17)).toBeCloseTo(1.194, 2)
})

test('view covers the box with tiles and projects the centre to the middle', () => {
  const v = mapView([19.076, 72.8777], 17, 320, 280)
  const c = v.project([19.076, 72.8777])
  expect(c.x).toBeCloseTo(160, 3)
  expect(c.y).toBeCloseTo(140, 3)
  expect(v.tiles.length).toBeGreaterThanOrEqual(4)
  expect(v.tiles.every((t) => t.px > -256 && t.px < 320 && t.py > -256 && t.py < 280)).toBe(true)
})

test('fit zooms out until a long route fits', () => {
  const small = fitZoom([[19.076, 72.8777], [19.0762, 72.8779]], 320, 280)
  const big = fitZoom([[19.076, 72.8777], [19.1, 72.9]], 320, 280)
  expect(small).toBe(17)
  expect(big).toBeLessThan(17)
  expect(boundsCentre([[0, 0], [2, 4]])).toEqual([1, 2])
})
