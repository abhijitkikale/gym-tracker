import { PhotoHead } from '../components/Photo'
import { photos } from '../assets/photos'
import Icon from '../components/Icon'
import { useEffect, useState } from 'react'
import type { GymDb } from '../db/db'
import type { Profile } from '../db/types'
import type { GymOpen } from '../lib/gymOpen'
import { toDateKey } from '../lib/dateKey'
import BodyScreen from './BodyScreen'
import InstallCard from '../components/InstallCard'
import AboutScreen from './AboutScreen'
import ExerciseLibraryScreen from './ExerciseLibraryScreen'
import ProgressScreen from './ProgressScreen'
import RoutinesScreen from './RoutinesScreen'
import AnalyticsScreen from './AnalyticsScreen'
import GuideScreen from './GuideScreen'
import ProfileScreen from './ProfileScreen'
import WalkScreen from './WalkScreen'
import PhotoLogScreen from './PhotoLogScreen'
import SettingsScreen from './SettingsScreen'

type View = 'menu' | 'progress' | 'body' | 'library' | 'routines' | 'analytics' | 'profile' | 'guide' | 'settings' | 'about' | 'walk' | 'photos'

export default function MoreScreen({
  db,
  profile,
  onOpenHealth,
  onRestored,
  onProfileChange,
  onOpenGym,
  onRunWizard,
  onViewChange,
  onReset,
  initialView = 'menu',
}: {
  db: GymDb
  profile: Profile
  onOpenHealth: () => void
  onRestored: () => void
  onProfileChange?: (p: Profile) => void
  /** Opens gym mode for a date (used by Progress). */
  onOpenGym?: (date: string, opts?: GymOpen) => void
  initialView?: View
  /** Re-runs the set-up guide. */
  onRunWizard?: () => void
  /** Reports which page is open, for the help button. */
  onViewChange?: (view: string) => void
  /** Called after Settings deleted all data. */
  onReset?: () => void
}) {
  const [view, setView] = useState<View>(initialView)
  const [showInstall, setShowInstall] = useState(false)
  const back = () => setView('menu')
  useEffect(() => {
    onViewChange?.(view)
  }, [view, onViewChange])
  if (view === 'progress')
    return (
      <ProgressScreen
        db={db}
        profile={profile}
        onBack={back}
        onOpenGym={onOpenGym}
        onOpenBody={() => setView('body')}
        onOpenHealth={onOpenHealth}
        onOpenSettings={() => setView('settings')}
      />
    )
  if (view === 'body') return <BodyScreen db={db} profile={profile} onBack={back} />
  if (view === 'profile' && onProfileChange) return <ProfileScreen db={db} profile={profile} onBack={back} onProfileChange={onProfileChange} onRunWizard={onRunWizard} />
  if (view === 'guide') return <GuideScreen onBack={back} />
  if (view === 'analytics') return <AnalyticsScreen db={db} profile={profile} onBack={back} />
  if (view === 'routines')
    return (
      <RoutinesScreen
        db={db}
        profile={profile}
        onBack={back}
        onStart={onOpenGym ? (id) => onOpenGym(toDateKey(new Date()), { routineId: id }) : undefined}
        onProfileChange={onProfileChange}
      />
    )
  if (view === 'library') return <ExerciseLibraryScreen db={db} profile={profile} onBack={back} onUse={onOpenGym ? (id) => onOpenGym(toDateKey(new Date()), { exerciseId: id }) : undefined} />
  if (view === 'photos') return <PhotoLogScreen db={db} profile={profile} onBack={back} />
  if (view === 'walk') return <WalkScreen db={db} profile={profile} onBack={back} />
  if (view === 'about')
    return (
      <AboutScreen
        onBack={back}
        extra={
          <>
            <button type="button" onClick={() => setShowInstall(true)}>
              Install steps
            </button>
            {showInstall && <InstallCard force />}
          </>
        }
      />
    )
  if (view === 'settings')
    return (
      <SettingsScreen
        db={db}
        profile={profile}
        onBack={back}
        onRestored={onRestored}
        onSaved={onProfileChange}
        onOpenAbout={() => setView('about')}
        onOpenGuide={() => setView('guide')}
        onReset={onReset}
      />
    )
  return (
    <section className="gym">
      <PhotoHead src={photos.bannerPlates}>
        <h1>More</h1>
      </PhotoHead>
      <ul className="sheet-list menu-list">
        <li>
          <button type="button" onClick={() => setView('progress')}>
            <Icon name="chart" size={20} />
            Progress
          </button>
        </li>
        <li>
          <button type="button" onClick={() => setView('analytics')}>
            <Icon name="chart" size={20} />
            Analytics
          </button>
        </li>
        <li>
          <button type="button" onClick={() => setView('body')}>
            <Icon name="run" size={20} />
            Body sizes
          </button>
        </li>
        <li>
          <button type="button" onClick={() => setView('routines')}>
            <Icon name="dumbbell" size={20} />
            Routines
          </button>
        </li>
        {onRunWizard && (
          <li>
            <button type="button" onClick={onRunWizard}>
              <Icon name="dumbbell" size={20} />
              Set-up guide
            </button>
          </li>
        )}
        <li>
          <button type="button" onClick={() => setView('guide')}>
            <Icon name="dumbbell" size={20} />
            User guide
          </button>
        </li>
        {onProfileChange && (
          <li>
            <button type="button" onClick={() => setView('profile')}>
              <Icon name="run" size={20} />
              Profile
            </button>
          </li>
        )}
        <li>
          <button type="button" onClick={() => setView('library')}>
            <Icon name="dumbbell" size={20} />
            Exercise library
          </button>
        </li>
        <li>
          <button type="button" onClick={() => setView('photos')}>
            <Icon name="scale" size={20} />
            Progress photo log
          </button>
        </li>
        <li>
          <button type="button" onClick={() => setView('walk')}>
            <Icon name="steps" size={20} />
            Walk tracker
          </button>
        </li>
        {profile.sex === 'female' && (
          <li>
            <button type="button" onClick={onOpenHealth}>
              <Icon name="heart" size={20} />
              Period calendar
            </button>
          </li>
        )}
        <li>
          <button type="button" disabled>
            <Icon name="bolt" size={20} />
            Supplements <span className="muted">Later</span>
          </button>
        </li>
        <li>
          <button type="button" onClick={() => setView('settings')}>
            <Icon name="more" size={20} />
            Settings
          </button>
        </li>
        <li>
          <button type="button" onClick={() => setView('about')}>
            <Icon name="heart" size={20} />
            About and privacy
          </button>
        </li>
      </ul>
    </section>
  )
}
