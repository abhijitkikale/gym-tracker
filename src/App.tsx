import { useCallback, useEffect, useRef, useState } from 'react'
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
import WizardScreen from './screens/WizardScreen'
import HelpSheet from './components/HelpSheet'
import WelcomeGuide, { guideSeen, markGuideSeen } from './components/WelcomeGuide'
import { needsWizard } from './lib/wizard'
import { loadNav, NAV_MAX_AGE_MS, saveNav } from './lib/navState'
import InstallChooser, { installAsked } from './components/InstallChooser'
import { currentInstallKind } from './lib/install'
import WalkScreen from './screens/WalkScreen'

export default function App({ db: injected, splash = false, privacy = false, wizard = false }: { db?: GymDb; splash?: boolean; privacy?: boolean; wizard?: boolean } = {}) {
  // Production only: reopen on the screen the user left, if that was under 30 minutes ago.
  const [resume] = useState(() => (wizard ? loadNav() : null))
  // Held in memory only: a new page load shows the splash again (unless resuming); tab switches never do.
  const [splashUp, setSplashUp] = useState(splash && !resume)
  // First-launch notice (also shown again when its version is raised); off by default for tests.
  const [privacyUp, setPrivacyUp] = useState(() => privacy && !privacyAccepted())
  const [db] = useState<GymDb>(() => injected ?? openDb())
  const [profile, setProfile] = useState<Profile | null>(null)
  const [tab, setTab] = useState<TabId>(resume?.tab ?? 'today')
  const [gymDate, setGymDate] = useState<string | null>(resume?.gymDate ?? null)
  const [walkOpen, setWalkOpen] = useState(false)
  const [moreKey, setMoreKey] = useState(0)
  const [moreView, setMoreView] = useState<'menu' | 'settings' | 'progress' | 'routines' | 'guide'>((resume?.moreView as 'menu') ?? 'menu')
  const [reloadKey, setReloadKey] = useState(0)
  const [gymOpts, setGymOpts] = useState<GymOpen>(resume?.routineId ? { routineId: resume.routineId } : {})
  const lastSaved = useRef(Date.now())
  const [reminderHidden, setReminderHidden] = useState(false)
  const [wizardUp, setWizardUp] = useState(false)
  // First open in the browser (not yet installed): offer the home-screen install once.
  const [installUp, setInstallUp] = useState(() => wizard && !installAsked() && currentInstallKind(false) !== 'installed')
  const [helpOpen, setHelpOpen] = useState(false)
  const [moreTopic, setMoreTopic] = useState('more')
  const [welcomeUp, setWelcomeUp] = useState(() => wizard && !guideSeen())
  const onMoreView = useCallback((v: string) => setMoreTopic(v === 'menu' ? 'more' : v), [])
  const updateAvailable = useUpdateAvailable()
  const [updateHidden, setUpdateHidden] = useState(false)

  useEffect(() => {
    let cancelled = false
    prepareExercises(db)
      .then(() => getActiveProfile(db))
      .then(async (p) => {
        const hasData = (await db.sets.count()) + (await db.bodyReadings.count()) + (await db.workouts.count()) > 0
        if (!cancelled) {
          setProfile(p)
          setWizardUp(wizard && needsWizard(p, hasData))
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [db, wizard])

  useEffect(() => {
    const theme = profile?.theme === 'light' ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f4f4f7' : '#0a0a0d')
  }, [profile?.theme])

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

  /** After Settings deleted all data: reload as a brand-new profile and offer the set-up guide. */
  const wasReset = useCallback(() => {
    prepareExercises(db)
      .then(() => getActiveProfile(db))
      .then((p) => {
        setProfile(p)
        setGymDate(null)
        setMoreKey((k) => k + 1)
        setMoreView('menu')
        setTab('today')
        setReloadKey((k) => k + 1)
        setWizardUp(true)
        setWelcomeUp(true)
      })
      .catch(() => {})
  }, [db])

  const openGuide = useCallback(() => {
    setHelpOpen(false)
    setWelcomeUp(false)
    markGuideSeen()
    setGymDate(null)
    setMoreView('guide')
    setMoreKey((k) => k + 1)
    setTab('more')
  }, [])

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

  // Remember the screen (and when) so closing and reopening returns here; after 30 minutes go back to Today.
  const navRef = useRef({ tab, gymDate, routineId: gymOpts.routineId, moreView: moreTopic === 'more' ? 'menu' : moreTopic })
  navRef.current = { tab, gymDate, routineId: gymOpts.routineId, moreView: moreTopic === 'more' ? 'menu' : moreTopic }
  useEffect(() => {
    if (!wizard) return
    const save = () => {
      saveNav(navRef.current)
      lastSaved.current = Date.now()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') return save()
      const age = Date.now() - lastSaved.current
      if (age > NAV_MAX_AGE_MS) {
        setWalkOpen(false)
        setGymDate(null)
        setMoreKey((k) => k + 1)
        setMoreView('menu')
        setTab('today')
      }
    }
    save()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', save)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', save)
    }
  }, [wizard])
  useEffect(() => {
    if (wizard) saveNav(navRef.current)
    lastSaved.current = Date.now()
  }, [wizard, tab, gymDate, gymOpts.routineId, moreTopic])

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
      {profile && wizardUp && !splashUp && !privacyUp && !installUp && (
        <main className="app-main">
          <WizardScreen
            db={db}
            profile={profile}
            onDone={(p) => {
              setProfile(p)
              setWizardUp(false)
              setReloadKey((k) => k + 1)
            }}
          />
        </main>
      )}
      {profile && !wizardUp && !splashUp && !privacyUp && (
        <div className="help-bar">
          <button type="button" className="help-btn" aria-label="Help for this page" onClick={() => setHelpOpen(true)}>
            ?
          </button>
        </div>
      )}
      <main className="app-main" key={reloadKey} hidden={(wizardUp || installUp) && !splashUp && !privacyUp}>
        {walkOpen && profile && <WalkScreen db={db} profile={profile} onBack={() => setWalkOpen(false)} />}
        {!walkOpen && tab === 'today' && profile && (
          <TodayScreen db={db} profile={profile} onOpenGym={openGym} onOpenProgress={openProgress} onOpenRoutines={openRoutines} onOpenWalk={() => setWalkOpen(true)} />
        )}
        {!walkOpen &&
          tab === 'calendar' &&
          profile &&
          (gymDate ? (
            <GymScreen db={db} profile={profile} date={gymDate} onBack={() => setGymDate(null)} onOpenWalk={() => setWalkOpen(true)} open={gymOpts} onRoutineChange={(id) => setGymOpts((o) => (o.routineId === id ? o : { ...o, routineId: id }))} />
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
            onRunWizard={() => setWizardUp(true)}
            onViewChange={onMoreView}
            onReset={wasReset}
          />
        )}
      </main>
      {helpOpen && <HelpSheet topic={walkOpen ? 'walk' : tab === 'today' ? 'today' : tab === 'calendar' ? (gymDate ? 'gym' : 'calendar') : tab === 'health' ? 'health' : moreTopic} onClose={() => setHelpOpen(false)} onOpenGuide={openGuide} />}
      {welcomeUp && !wizardUp && !installUp && !splashUp && !privacyUp && profile && (
        <WelcomeGuide
          onClose={() => {
            markGuideSeen()
            setWelcomeUp(false)
          }}
          onOpenGuide={openGuide}
        />
      )}
      {installUp && !splashUp && !privacyUp && profile && <InstallChooser onClose={() => setInstallUp(false)} />}
      <TabBar active={tab} onChange={changeTab} />
      {!splashUp && privacyUp && <PrivacyScreen onAccept={() => setPrivacyUp(false)} />}
      {splashUp && <Splash onEnter={() => setSplashUp(false)} />}
    </>
  )
}
