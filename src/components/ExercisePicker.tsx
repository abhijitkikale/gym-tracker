import { useMemo, useState } from 'react'
import { DAY_TYPES, dayTypeGroups, dayTypeLabel } from '../lib/dayTypes'
import { STARTER_LIB_MAP } from '../data/starterLibMap'
import type { LibraryExercise } from '../data/libraryTypes'
import type { GymDb } from '../db/db'
import type { Exercise } from '../db/types'
import { suggestByPart } from '../lib/dayParts'
import { libImageUrls } from '../lib/libImages'
import { isCardioLike, searchLibrary } from '../lib/library'
import { muscleLabel, PAIRED_MUSCLE } from '../lib/muscles'
import BodyMap from './BodyMap'
import ExerciseInfo from './ExerciseInfo'
import MissingExercise from './MissingExercise'

const TYPE_CHIPS = DAY_TYPES.filter((d) => ['push', 'pull', 'legs', 'upper', 'lower', 'full', 'cardio'].includes(d.id))

interface Props {
  db: GymDb
  lib: LibraryExercise[]
  /** many: tick boxes that add and remove. one: choose a single exercise. */
  mode: 'many' | 'one'
  isPicked: (e: LibraryExercise) => boolean
  onPick: (e: LibraryExercise) => void
  dayType?: string
  /** When given, the Push / Pull / Legs chips are shown and this is called when one is tapped. */
  onDayType?: (t: string) => void
  /** Own exercises (no library entry) to show as a short list. */
  own?: { id: string; name: string }[]
  onPickOwn?: (id: string) => void
  isOwnPicked?: (id: string) => boolean
  onCreated: (row: Exercise) => void
}

/** One way to choose an exercise everywhere: day type, then parts of the muscles, then the body map, the library, and adding your own. */
export default function ExercisePicker({ db, lib, mode, isPicked, onPick, dayType, onDayType, own = [], onPickOwn, isOwnPicked, onCreated }: Props) {
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState('')
  const [more, setMore] = useState(8)
  const [missing, setMissing] = useState(false)
  const groups = dayTypeGroups(dayType)
  const pool = useMemo(() => (groups.length ? lib.filter((e) => groups.includes(e.group)) : lib), [lib, groups])
  const common = useMemo(() => new Set(Object.values(STARTER_LIB_MAP)), [])
  const sections = useMemo(() => suggestByPart(dayType, pool, common), [dayType, pool, common])
  const byMuscle = muscle ? searchLibrary(lib, q, { muscle }) : []
  const results = muscle ? byMuscle.slice(0, more) : q.trim() ? searchLibrary(lib, q).slice(0, 8) : []
  const partner = muscle ? PAIRED_MUSCLE[muscle] : undefined
  const byPartner = partner ? searchLibrary(lib, q, { muscle: partner }).filter((e) => e.level !== 'expert').slice(0, 6) : []
  const verb = mode === 'many' ? 'Add' : 'Choose'

  const row = (e: LibraryExercise) => (
    <li key={e.libId} className="pick-row">
      <label className="lib-row">
        <input
          type="checkbox"
          checked={isPicked(e)}
          onChange={() => onPick(e)}
          aria-label={`${mode === 'many' ? 'Tick' : 'Choose'} ${e.name}`}
        />
        {libImageUrls(e.libId)[0] && <img src={libImageUrls(e.libId)[0]} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />}
        <span>{e.name}</span>
      </label>
      <ExerciseInfo e={e} db={db} />
    </li>
  )

  return (
    <div className="exercise-picker">
      <label className="find-box">
        <strong>Find an exercise</strong>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Start typing, for example bench" autoComplete="off" aria-autocomplete="list" />
      </label>
      {results.length > 0 && (
        <ul className={muscle ? 'sheet-list' : 'sheet-list suggest-list'} aria-label={muscle ? undefined : 'Matching exercises'}>
          {results.map((e) => (
            <li key={e.libId} className="pick-row">
              <button type="button" className="lib-row" aria-label={`${verb} ${e.name}`} onClick={() => { onPick(e); setQ('') }}>
                {libImageUrls(e.libId)[0] && <img src={libImageUrls(e.libId)[0]} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />}
                <span>{e.name}</span>
              </button>
              <ExerciseInfo e={e} db={db} />
            </li>
          ))}
        </ul>
      )}
      {onDayType && (
        <>
          <p className="muted">What are you training?</p>
          <div className="chip-row" role="group" aria-label="Type of day">
            {TYPE_CHIPS.map((t) => (
              <button key={t.id} type="button" aria-pressed={dayType === t.id} onClick={() => onDayType(dayType === t.id ? '' : t.id)}>
                {t.label}
              </button>
            ))}
          </div>
        </>
      )}
      {onDayType && !dayType && <p className="muted hint">Tap Push, Pull, Legs or another day above to see ideas for each part of the muscles.</p>}
      {dayType !== 'cardio' && sections.length > 0 && (
        <>
          <h3>{dayTypeLabel(dayType)} day: {mode === 'many' ? 'tick what you want' : 'choose one'}</h3>
          {sections.map((sec) => (
            <div key={sec.label}>
              <h4 className="part-head">{sec.label}</h4>
              <ul className="sheet-list tick-list">{sec.items.map(row)}</ul>
            </div>
          ))}
        </>
      )}
      {dayType === 'cardio' && (
        <>
          <h3>Cardio day: {mode === 'many' ? 'tick what you want' : 'choose one'}</h3>
          <p className="muted">Burpees, mountain climbers, skipping, running, walking and other heart-rate exercises.</p>
          <ul className="sheet-list tick-list">
            {lib
              .filter(isCardioLike)
              .sort((a, b) => a.name.localeCompare(b.name))
              .map(row)}
          </ul>
        </>
      )}
      {own.length > 0 && onPickOwn && (
        <>
          <h4 className="part-head">My own exercises</h4>
          <ul className="sheet-list tick-list">
            {own.map((o) => (
              <li key={o.id}>
                <label className="lib-row">
                  <input type="checkbox" name={mode === 'one' ? 'picked-exercise' : undefined} checked={!!isOwnPicked?.(o.id)} onChange={() => onPickOwn(o.id)} aria-label={`${mode === 'many' ? 'Tick' : 'Choose'} ${o.name}`} />
                  <span>{o.name}</span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="muted">Or pick a body part to see its exercises{muscle ? `: ${muscleLabel(muscle)}` : ''}.</p>
      <BodyMap selected={muscle} onPick={(m) => { setMuscle(m); setMore(8) }} />
      {byPartner.length > 0 && partner && (
        <>
          <h4 className="part-head">Usually done with {muscleLabel(muscle).toLowerCase()}: {muscleLabel(partner).toLowerCase()}</h4>
          <ul className="sheet-list">
            {byPartner.map((e) => (
              <li key={e.libId} className="pick-row">
                <button type="button" className="lib-row" aria-label={`${verb} ${e.name}`} onClick={() => onPick(e)}>
                  {libImageUrls(e.libId)[0] && <img src={libImageUrls(e.libId)[0]} alt="" loading="lazy" onError={(ev) => { ev.currentTarget.style.display = 'none' }} />}
                  <span>{e.name}</span>
                </button>
                <ExerciseInfo e={e} db={db} />
              </li>
            ))}
          </ul>
        </>
      )}
      {muscle && byMuscle.length > more && (
        <button type="button" onClick={() => setMore((n) => n + 12)}>Show more {muscleLabel(muscle).toLowerCase()} exercises</button>
      )}
      {!missing ? (
        <button type="button" onClick={() => setMissing(true)}>Can&apos;t find it? Add your own exercise</button>
      ) : (
        <MissingExercise
          db={db}
          lib={lib}
          initialName={q}
          onUseLibrary={(e) => {
            onPick(e)
            setMissing(false)
            setQ('')
          }}
          onCreated={(e) => {
            onCreated(e)
            setMissing(false)
            setQ('')
          }}
        />
      )}
    </div>
  )
}
