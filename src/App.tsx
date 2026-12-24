import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { PrivacyScreen, privacyAccepted } from './components/PrivacyNotice'
import Splash from './components/Splash'
import TabBar, { type TabId } from './components/TabBar'
import { backupMessage, describeLastBackup, shareBackup, shouldRemindBackup } from './db/backup'
import { openDb, type GymDb } from './db/db'
import { prepareExercises } from './db/exerciseRepo'
import { applyUpdate, useUpdateAvailable } from './lib/updater'
import { getActiveProfile, updateProfile } from './db/profileRepo'
import type { Profile } from './db/types'
import type { GymOpen } from './lib/gymOpen'
import CalendarScreen from './screens/CalendarScreen'
import GymScreen from './screens/GymScreen'
import HealthScreen from './screens/HealthScreen'
import MoreScreen from './screens/MoreScreen'
import ProgressScreen from './screens/ProgressScreen'
import TodayScreen from './screens/TodayScreen'
import WizardScreen from './screens/WizardScreen'
import HelpSheet from './components/HelpSheet'
import WelcomeGuide, { guideSeen, markGuideSeen } from './components/WelcomeGuide'
import { needsWizard } from './lib/wizard'
import { loadNav, sameDay, saveNav } from './lib/navState'
import { toDateKey } from './lib/dateKey'
import { finishSession } from './db/sessionRepo'
import InstallChooser, { installAsked } from './components/InstallChooser'
import { currentInstallKind } from './lib/install'
import WalkScreen from './screens/WalkScreen'

/** When this phone first opened the app (remembered on the phone), so a new user is not nagged to back up on day one. */
function firstSeenMs(): number | undefined {
  try {
    const k = 'gym.firstSeen'
    const v = Number(localStorage.getItem(k))
    if (Number.isFinite(v) && v > 0) return v
    const now = Date.now()
    localStorage.setItem(k, String(now))
    return now
  } catch {
    return undefined
  }
}

function BackupPopup({ onShown, children }: { onShown: () => void; children: ReactNode }) {
  useEffect(onShown, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="popup-shade">
      <div role="dialog" aria-label="Backup reminder" className="card backup-popup">
        {children}
      </div>
    </div>
  )
}

export default function App({ db: injected, splash = false, privacy = false, wizard = false }: { db?: GymDb; splash?: boolean; privacy?: boolean; wizard?: boolean } = {}) {
  // Production only: reopen on the screen the user left, if that was earlier today. The first open of a new day starts at the first screen.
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
  const [moreView, setMoreView] = useState<'menu' | 'settings' | 'body' | 'routines' | 'guide'>((resume?.moreView as 'menu') ?? 'menu')
  const [reloadKey, setReloadKey] = useState(0)
  const [gymOpts, setGymOpts] = useState<GymOpen>(resume?.routineId ? { routineId: resume.routineId } : {})
  const lastSaved = useRef(Date.now())
  const ASKED_KEY = 'gym.backupAsked'
  const [reminderHidden, setReminderHidden] = useState(() => {
    try {
      return localStorage.getItem(ASKED_KEY) === toDateKey(new Date())
    } catch {
      return false
    }
  })
  const [backupMsg, setBackupMsg] = useState('')
  // Saved as soon as the pop-up appears, so it comes once a day even if the app is just closed.
  const rememberReminder = () => {
    try {
      localStorage.setItem(ASKED_KEY, toDateKey(new Date()))
    } catch {
      // private mode: it will simply ask again next launch
    }
  }
  const hideReminderToday = () => {
    rememberReminder()
    setReminderHidden(true)
  }
  const backUpNow = async () => {
    try {
      const r = await shareBackup(db)
      if (r.method === 'cancelled') {
        setBackupMsg(backupMessage(r))
        return
      }
      const p = await updateProfile(db, { lastBackupAt: new Date().toISOString() })
      setProfile(p)
      setBackupMsg(`Backup saved. ${backupMessage(r)}`)
    } catch {
      setBackupMsg('Could not back up. Open More, then Settings, and try Back up there.')
    }
  }
  const [wizardUp, setWizardUp] = useState(false)
  // First open in the browser (not yet installed): offer the home-screen install once.
  const [installUp, setInstallUp] = useState(() => wizard && !installAsked() && currentInstallKind(false) !== 'installed')
  const [helpOpen, setHelpOpen] = useState(false)
  const [moreTopic, setMoreTopic] = useState('more')
  // An unfinished workout from today: ask on opening whether to carry on.
  const [unfinished, setUnfinished] = useState<{ id: string; routineId: string; name: string } | null>(null)
  const asked = useRef(false)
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
    if (!wizard || !profile || wizardUp || splashUp || privacyUp || installUp || asked.current) return
    asked.current = true
    const today = toDateKey(new Date())
    db.sessions
      .where('[profileId+date]')
      .equals([profile.id, today])
      .filter((x) => !x.endedAt && !!x.routineId)
      .first()
      .then((open) => {
        if (!open?.routineId) return
        if (gymDate === today && gymOpts.routineId === open.routineId) return // already on it
        setUnfinished({ id: open.id, routineId: open.routineId, name: open.name ?? 'your workout' })
      })
      .catch(() => {})
  }, [wizard, profile, wizardUp, splashUp, privacyUp, installUp, db, gymDate, gymOpts.routineId])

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

  /** The Progress tab: calendar on top, the charts below it. */
  const openProgress = useCallback(() => {
    setGymDate(null)
    setTab('calendar')
  }, [])

  const openMore = useCallback((view: 'body' | 'settings') => {
    setMoreView(view)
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
      if (!sameDay(Date.now(), lastSaved.current)) {
        setSplashUp(splash)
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
  }, [wizard, splash])
  useEffect(() => {
    if (wizard) saveNav(navRef.current)
    lastSaved.current = Date.now()
  }, [wizard, tab, gymDate, gymOpts.routineId, moreTopic])

  const bgKind = tab === 'today' ? 'floor' : tab === 'calendar' ? (gymDate ? 'floor' : 'rack') : 'plates'

  return (
    <>
      <div className="app-bg" data-bg={bgKind} aria-hidden="true" />
      {!splashUp && !privacyUp && !wizardUp && !installUp && !unfinished && profile && !reminderHidden && (backupMsg !== '' || shouldRemindBackup(profile.lastBackupAt, new Date(), 1, firstSeenMs())) && (
        <BackupPopup onShown={rememberReminder}>
          <span>{backupMsg || `Daily reminder: back up your workouts so nothing is lost. Last backup: ${describeLastBackup(profile.lastBackupAt)}.`}</span>{' '}
          {!backupMsg.startsWith('Backup saved') && (
            <button type="button" className="primary" onClick={() => void backUpNow()}>
              Back up now
            </button>
          )}{' '}
          <button type="button" onClick={hideReminderToday}>
            {backupMsg.startsWith('Backup saved') ? 'Close' : 'Later'}
          </button>
        </BackupPopup>
      )}
      {unfinished && !splashUp && !privacyUp && !wizardUp && !installUp && (
        <div role="dialog" aria-label="Continue your workout" className="card backup-banner continue-card">
          <strong>Continue from where you left?</strong>
          <p className="muted">You started {unfinished.name} today and have not finished it.</p>
          <button
            type="button"
            className="primary"
            onClick={() => {
              openGym(toDateKey(new Date()), { routineId: unfinished.routineId })
              setUnfinished(null)
            }}
          >
            Continue workout
          </button>{' '}
          <button type="button" onClick={() => setUnfinished(null)}>
            Not now
          </button>{' '}
          <button
            type="button"
            onClick={() => {
              void finishSession(db, unfinished.id)
              setUnfinished(null)
            }}
          >
            End it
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
            persist={wizard}
            onDone={(p) => {
              setProfile(p)
              setWizardUp(false)
              setReloadKey((k) => k + 1)
            }}
          />
        </main>
      )}
      {profile && !wizardUp && !splashUp && !privacyUp && (walkOpen || tab !== 'today') && (
        <div className="help-bar">
          <button type="button" className="help-btn" aria-label="Help for this page" onClick={() => setHelpOpen(true)}>
            ?
          </button>
        </div>
      )}
      <main className="app-main" key={reloadKey} hidden={(wizardUp || installUp) && !splashUp && !privacyUp}>
        {walkOpen && profile && <WalkScreen db={db} profile={profile} onBack={() => setWalkOpen(false)} />}
        {!walkOpen && tab === 'today' && profile && (
          <TodayScreen db={db} profile={profile} onHelp={() => setHelpOpen(true)} onOpenGym={openGym} onOpenProgress={openProgress} onOpenRoutines={openRoutines} onOpenWalk={() => setWalkOpen(true)} />
        )}
        {!walkOpen &&
          tab === 'calendar' &&
          profile &&
          (gymDate ? (
            <GymScreen db={db} profile={profile} date={gymDate} onBack={() => setGymDate(null)} onOpenWalk={() => setWalkOpen(true)} open={gymOpts} onRoutineChange={(id) => setGymOpts((o) => (o.routineId === id ? o : { ...o, routineId: id }))} />
          ) : (
            <>
              <CalendarScreen db={db} profileId={profile.id} onOpenDate={openGym} />
              <ProgressScreen db={db} profile={profile} onOpenGym={openGym} onOpenBody={() => openMore('body')} onOpenHealth={() => changeTab('health')} onOpenSettings={() => openMore('settings')} />
            </>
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
