import { useCallback, useEffect, useState } from 'react'
import { PrivacyScreen, privacyAccepted } from './components/PrivacyNotice'
import Splash from './components/Splash'
import TabBar, { type TabId } from './components/TabBar'
import { shouldRemindBackup } from './db/backup'
import { openDb, type GymDb } from './db/db'
import { prepareExercises } from './db/exerciseRepo'
import { applyUpdate, useUpdateAvailable } from './lib/updater'
import { getActiveProfile } from './db/profileRepo'
import type { Profile } from './db/types'
import type { GymOpen } from './lib/gymOpen'
import CalendarScreen from './screens/CalendarScreen'
import GymScreen from './screens/GymScreen'
import HealthScreen from './screens/HealthScreen'
import MoreScreen from './screens/MoreScreen'
import TodayScreen from './screens/TodayScreen'
import WalkScreen from './screens/WalkScreen'

export default function App({ db: injected, splash = false, privacy = false }: { db?: GymDb; splash?: boolean; privacy?: boolean } = {}) {
  // Held in memory only: a new page load shows the splash again; tab switches never do.
  const [splashUp, setSplashUp] = useState(splash)
  // First-launch notice (also shown again when its version is raised); off by default for tests.
  const [privacyUp, setPrivacyUp] = useState(() => privacy && !privacyAccepted())
  const [db] = useState<GymDb>(() => injected ?? openDb())
  const [profile, setProfile] = useState<Profile | null>(null)
  const [tab, setTab] = useState<TabId>('today')
  const [gymDate, setGymDate] = useState<string | null>(null)
  const [walkOpen, setWalkOpen] = useState(false)
  const [moreKey, setMoreKey] = useState(0)
  const [moreView, setMoreView] = useState<'menu' | 'settings' | 'progress' | 'routines'>('menu')
  const [reloadKey, setReloadKey] = useState(0)
  const [gymOpts, setGymOpts] = useState<GymOpen>({})
  const [reminderHidden, setReminderHidden] = useState(false)
  const updateAvailable = useUpdateAvailable()
  const [updateHidden, setUpdateHidden] = useState(false)

  useEffect(() => {
    let cancelled = false
    prepareExercises(db)
      .then(() => getActiveProfile(db))
      .then((p) => {
        if (!cancelled) setProfile(p)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db])

  /** After a backup restore: reload the profile and remount every screen. */
  const restored = useCallback(() => {
    prepareExercises(db)
      .then(() => getActiveProfile(db))
      .then((p) => {
        setProfile(p)
        setGymDate(null)
        setMoreKey((k) => k + 1)
        setMoreView('menu')
        setTab('today')
        setReloadKey((k) => k + 1)
      })
      .catch(() => {})
  }, [db])

  /** Opens gym mode for a date (used by the Calendar and the Today screen). */
  const openGym = useCallback((date: string, opts?: GymOpen) => {
    setGymOpts(opts ?? {})
    setTab('calendar')
    setGymDate(date)
  }, [])

  const openProgress = useCallback(() => {
    setGymDate(null)
    setMoreView('progress')
    setMoreKey((k) => k + 1)
    setTab('more')
  }, [])

  const openRoutines = useCallback(() => {
    setGymDate(null)
    setMoreView('routines')
    setMoreKey((k) => k + 1)
    setTab('more')
  }, [])

  const changeTab = (t: TabId) => {
    setWalkOpen(false)
    setGymDate(null)
    setMoreKey((k) => k + 1)
    setMoreView('menu')
    setTab(t)
  }

  const bgKind = tab === 'today' ? 'floor' : tab === 'calendar' ? (gymDate ? 'floor' : 'rack') : 'plates'

  return (
    <>
      <div className="app-bg" data-bg={bgKind} aria-hidden="true" />
      {!splashUp && !privacyUp && profile && !reminderHidden && shouldRemindBackup(profile.lastBackupAt, new Date()) && (
        <div role="region" aria-label="Backup reminder" className="card backup-banner">
          <span>It has been a while since your last backup.</span>{' '}
          <button
            type="button"
            onClick={() => {
              setMoreView('settings')
              setMoreKey((k) => k + 1)
              setGymDate(null)
              setTab('more')
            }}
          >
            Back up now
          </button>{' '}
          <button type="button" onClick={() => setReminderHidden(true)}>
            Later
          </button>
        </div>
      )}
      {!splashUp && !privacyUp && updateAvailable && !updateHidden && (
        <div role="region" aria-label="Update available" className="card backup-banner">
          <span>A new version is available.</span>{' '}
          <button type="button" onClick={applyUpdate}>
            Update now
          </button>{' '}
          <button type="button" onClick={() => setUpdateHidden(true)}>
            Later
          </button>
        </div>
      )}
      <main className="app-main" key={reloadKey}>
        {walkOpen && profile && <WalkScreen db={db} profile={profile} onBack={() => setWalkOpen(false)} />}
        {!walkOpen && tab === 'today' && profile && (
          <TodayScreen db={db} profile={profile} onOpenGym={openGym} onOpenProgress={openProgress} onOpenRoutines={openRoutines} onOpenWalk={() => setWalkOpen(true)} />
        )}
        {!walkOpen &&
          tab === 'calendar' &&
          profile &&
          (gymDate ? (
            <GymScreen db={db} profile={profile} date={gymDate} onBack={() => setGymDate(null)} onOpenWalk={() => setWalkOpen(true)} open={gymOpts} />
          ) : (
            <CalendarScreen db={db} profileId={profile.id} onOpenDate={openGym} />
          ))}
        {!walkOpen && tab === 'health' && (profile ? <HealthScreen db={db} profile={profile} /> : <h1>Health</h1>)}
        {!walkOpen && tab === 'more' && profile && (
          <MoreScreen
            key={moreKey}
            db={db}
            profile={profile}
            initialView={moreView}
            onProfileChange={setProfile}
            onOpenHealth={() => changeTab('health')}
            onOpenGym={openGym}
            onRestored={restored}
          />
        )}
      </main>
      <TabBar active={tab} onChange={changeTab} />
      {!splashUp && privacyUp && <PrivacyScreen onAccept={() => setPrivacyUp(false)} />}
      {splashUp && <Splash onEnter={() => setSplashUp(false)} />}
    </>
  )
}
