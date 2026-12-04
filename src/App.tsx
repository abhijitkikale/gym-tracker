import { useCallback, useEffect, useState } from 'react'
import Splash from './components/Splash'
import TabBar, { type TabId } from './components/TabBar'
import { shouldRemindBackup } from './db/backup'
import { openDb, type GymDb } from './db/db'
import { seedExercises } from './db/exerciseRepo'
import { getActiveProfile } from './db/profileRepo'
import type { Profile } from './db/types'
import CalendarScreen from './screens/CalendarScreen'
import GymScreen from './screens/GymScreen'
import HealthScreen from './screens/HealthScreen'
import MoreScreen from './screens/MoreScreen'
import TodayScreen from './screens/TodayScreen'

export default function App({ db: injected, splash = false }: { db?: GymDb; splash?: boolean } = {}) {
  // Held in memory only: a new page load shows the splash again; tab switches never do.
  const [splashUp, setSplashUp] = useState(splash)
  const [db] = useState<GymDb>(() => injected ?? openDb())
  const [profile, setProfile] = useState<Profile | null>(null)
  const [tab, setTab] = useState<TabId>('today')
  const [gymDate, setGymDate] = useState<string | null>(null)
  const [moreKey, setMoreKey] = useState(0)
  const [moreView, setMoreView] = useState<'menu' | 'settings' | 'progress'>('menu')
  const [reloadKey, setReloadKey] = useState(0)
  const [reminderHidden, setReminderHidden] = useState(false)

  useEffect(() => {
    let cancelled = false
    seedExercises(db)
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
    getActiveProfile(db)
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
  const openGym = useCallback((date: string) => {
    setTab('calendar')
    setGymDate(date)
  }, [])

  const openProgress = useCallback(() => {
    setGymDate(null)
    setMoreView('progress')
    setMoreKey((k) => k + 1)
    setTab('more')
  }, [])

  const changeTab = (t: TabId) => {
    setGymDate(null)
    setMoreKey((k) => k + 1)
    setMoreView('menu')
    setTab(t)
  }

  const bgKind = tab === 'today' ? 'floor' : tab === 'calendar' ? (gymDate ? 'floor' : 'rack') : 'plates'

  return (
    <>
      <div className="app-bg" data-bg={bgKind} aria-hidden="true" />
      {!splashUp && profile && !reminderHidden && shouldRemindBackup(profile.lastBackupAt, new Date()) && (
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
      <main className="app-main" key={reloadKey}>
        {tab === 'today' && profile && <TodayScreen db={db} profile={profile} onOpenGym={openGym} onOpenProgress={openProgress} />}
        {tab === 'calendar' &&
          profile &&
          (gymDate ? (
            <GymScreen db={db} profile={profile} date={gymDate} onBack={() => setGymDate(null)} />
          ) : (
            <CalendarScreen db={db} profileId={profile.id} onOpenDate={openGym} />
          ))}
        {tab === 'health' && (profile ? <HealthScreen db={db} profile={profile} /> : <h1>Health</h1>)}
        {tab === 'more' && profile && (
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
      {splashUp && <Splash onEnter={() => setSplashUp(false)} />}
    </>
  )
}
