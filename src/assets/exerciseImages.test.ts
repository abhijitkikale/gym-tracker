import { exerciseImage } from './exerciseImages'

test('finds a picture by starter id or library id, and returns undefined otherwise', () => {
  expect(exerciseImage('chest-pec-fly')).toBeTruthy()
  expect(exerciseImage('nope', 'lib:plank')).toBeTruthy()
  expect(exerciseImage('lib:no-such-exercise')).toBeUndefined()
  expect(exerciseImage(undefined)).toBeUndefined()
})
