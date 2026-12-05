import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { GymDb, newId } from './db'
import { exportAll, importAll } from './backup'
import { getActiveProfile } from './profileRepo'
import { seedExercises } from './exerciseRepo'
import { addPhotoNote, deletePhotoNote, listPhotoNotes, updatePhotoNote } from './photoRepo'
import { loadSampleData, removeSampleData } from './sampleData'

const fresh = () => new GymDb(`t-${newId()}`)

test('add, list newest first, update, delete; rejects bad input', async () => {
  const db = fresh()
  const p = await getActiveProfile(db)
  const a = await addPhotoNote(db, p.id, { date: '2026-01-01', pose: 'front', fileName: ' IMG_1.jpg ', weightKg: 80, note: ' x ' })
  await addPhotoNote(db, p.id, { date: '2026-02-01', pose: 'side', fileName: 'IMG_2.jpg' })
  expect(a).toMatchObject({ fileName: 'IMG_1.jpg', note: 'x' })
  expect((await listPhotoNotes(db, p.id)).map((r) => r.fileName)).toEqual(['IMG_2.jpg', 'IMG_1.jpg'])
  await updatePhotoNote(db, a.id, { date: '2026-03-01', pose: 'back', fileName: 'IMG_1b.jpg' })
  expect((await listPhotoNotes(db, p.id))[0]).toEqual({ id: a.id, profileId: p.id, date: '2026-03-01', pose: 'back', fileName: 'IMG_1b.jpg' })
  await deletePhotoNote(db, a.id)
  expect(await listPhotoNotes(db, p.id)).toHaveLength(1)
  await expect(addPhotoNote(db, p.id, { date: '2026-01-01', pose: 'front', fileName: '  ' })).rejects.toThrow()
  await expect(addPhotoNote(db, p.id, { date: 'bad', pose: 'front', fileName: 'a' })).rejects.toThrow()
  await expect(addPhotoNote(db, p.id, { date: '2026-01-01', pose: 'front', fileName: 'a', weightKg: 0 })).rejects.toThrow()
})

test('backup round trip keeps photo notes; old backups without the table still restore', async () => {
  const db = fresh()
  const p = await getActiveProfile(db)
  await addPhotoNote(db, p.id, { date: '2026-01-01', pose: 'front', fileName: 'IMG_1.jpg', weightKg: 80 })
  const file = JSON.parse(JSON.stringify(await exportAll(db)))
  expect(file.tables.photoNotes).toHaveLength(1)
  const target = fresh()
  await importAll(target, file)
  expect(await target.photoNotes.toArray()).toEqual(await db.photoNotes.toArray())
  delete file.tables.photoNotes
  const old = fresh()
  await importAll(old, file)
  expect(await old.photoNotes.count()).toBe(0)
})

test('sample data load and removal never touch photo notes', async () => {
  const db = fresh()
  const p = await getActiveProfile(db)
  await seedExercises(db)
  await addPhotoNote(db, p.id, { date: '2026-01-01', pose: 'front', fileName: 'IMG_1.jpg' })
  await loadSampleData(db, p.id, '2026-12-04')
  await removeSampleData(db, p.id)
  expect(await db.photoNotes.count()).toBe(1)
})

test('upgrading a version 1 database keeps its data and adds the photo table', async () => {
  const name = `t-${newId()}`
  const v1 = new Dexie(name)
  v1.version(1).stores({
    profiles: 'id',
    exercises: 'id, profileId, group',
    workouts: 'id, profileId, [profileId+date]',
    sets: 'id, profileId, exerciseId, [profileId+date]',
    cardio: 'id, profileId, exerciseId, [profileId+date]',
    food: 'id, profileId, [profileId+date]',
    habits: 'id, profileId, [profileId+date]',
    bodyReadings: 'id, profileId, [profileId+part]',
    bodyGoals: 'id, profileId, [profileId+part]',
    healthReadings: 'id, profileId, [profileId+kind]',
    periods: 'id, profileId, startDate',
  })
  await v1.table('food').add({ id: 'f1', profileId: 'p', date: '2026-01-01', name: 'Poha', kcal: 250, meal: 'breakfast' })
  await v1.table('bodyReadings').add({ id: 'b1', profileId: 'p', part: 'weight', date: '2026-01-01', value: 80 })
  v1.close()
  const db = new GymDb(name)
  expect(await db.food.get('f1')).toMatchObject({ name: 'Poha', kcal: 250 })
  expect(await db.bodyReadings.get('b1')).toMatchObject({ value: 80 })
  expect(await db.photoNotes.count()).toBe(0)
  await db.photoNotes.add({ id: 'n1', profileId: 'p', date: '2026-01-01', pose: 'front', fileName: 'a.jpg' })
  expect(await db.photoNotes.where('profileId').equals('p').count()).toBe(1)
})
