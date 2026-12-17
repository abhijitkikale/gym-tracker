import { parseVideoUrl, youtubeSearchUrl } from './videoUrl'

test('accepts YouTube links in common forms', () => {
  expect(parseVideoUrl('https://www.youtube.com/watch?v=abc123DEF45')).toContain('watch?v=abc123DEF45')
  expect(parseVideoUrl('youtu.be/abc123DEF45')).toBe('https://youtu.be/abc123DEF45')
  expect(parseVideoUrl('https://m.youtube.com/shorts/abc123DEF45')).toContain('/shorts/abc123DEF45')
})

test('rejects other sites, junk and empty input', () => {
  for (const bad of ['', '  ', 'hello', 'https://example.com/watch?v=1', 'javascript:alert(1)', 'https://youtube.com/', 'https://evil.com/youtube.com/watch']) {
    expect(parseVideoUrl(bad)).toBeNull()
  }
})

test('builds a YouTube search for the exercise', () => {
  expect(youtubeSearchUrl('Barbell Squat')).toBe('https://www.youtube.com/results?search_query=Barbell%20Squat%20how%20to')
})

import { muscleWikiUrl } from './videoUrl'
describe('muscleWikiUrl', () => {
  it('links to the muscle page, or the index', () => {
    expect(muscleWikiUrl('chest')).toBe('https://musclewiki.com/exercises/chest')
    expect(muscleWikiUrl('quadriceps')).toBe('https://musclewiki.com/exercises/quads')
    expect(muscleWikiUrl()).toBe('https://musclewiki.com/exercises')
  })
})

import { muscleWikiSearchUrl } from './videoUrl'
test('muscleWikiSearchUrl searches musclewiki.com for the exercise', () => {
  expect(muscleWikiSearchUrl('Barbell curl')).toBe('https://duckduckgo.com/?q=!ducky%20site%3Amusclewiki.com%2Fexercise%20Barbell%20curl')
})
