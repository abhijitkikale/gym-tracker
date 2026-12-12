import { muscleWikiFor, youtubeSearchUrl } from '../lib/videoUrl'

/** The same video links everywhere: YouTube search, MuscleWiki, and the person's own saved video. */
export default function ExerciseLinks({ name, muscle, group, videoUrl }: { name: string; muscle?: string; group?: string; videoUrl?: string }) {
  return (
    <p className="exercise-links">
      <a href={youtubeSearchUrl(name)} target="_blank" rel="noopener noreferrer">
        YouTube
      </a>
      {' · '}
      <a href={muscleWikiFor(muscle, group)} target="_blank" rel="noopener noreferrer">
        MuscleWiki
      </a>
      {videoUrl && (
        <>
          {' · '}
          <a href={videoUrl} target="_blank" rel="noopener noreferrer">
            My video
          </a>
        </>
      )}
    </p>
  )
}
