// Usage: node scripts/build-library.mjs <path to free-exercise-db dist/exercises.json>
// Converts the public-domain free-exercise-db text into src/data/library.json. Images are never copied.
import { readFileSync, writeFileSync } from 'node:fs'

const src = process.argv[2]
if (!src) {
  console.error('Usage: node scripts/build-library.mjs <exercises.json>')
  process.exit(1)
}

const GROUP = {
  chest: 'chest',
  lats: 'back',
  'middle back': 'back',
  'lower back': 'back',
  traps: 'back',
  shoulders: 'shoulders',
  neck: 'shoulders',
  biceps: 'biceps',
  triceps: 'triceps',
  quadriceps: 'legs',
  hamstrings: 'legs',
  adductors: 'legs',
  abductors: 'legs',
  glutes: 'glutes',
  calves: 'calves',
  abdominals: 'core',
  forearms: 'forearms',
}
const SKIP = new Set(['stretching', 'strongman'])
const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const raw = JSON.parse(readFileSync(src, 'utf8'))
const used = new Map()
const out = []
for (const e of raw) {
  if (SKIP.has(e.category)) continue
  const group = e.category === 'cardio' ? 'cardio' : GROUP[e.primaryMuscles?.[0]]
  if (!group || !e.instructions?.length) continue
  let id = slug(e.name)
  const n = (used.get(id) ?? 0) + 1
  used.set(id, n)
  if (n > 1) id = `${id}-${n}`
  const plain = e.name.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim()
  out.push({
    libId: `lib:${id}`,
    name: e.name,
    group,
    equipment: e.equipment ?? 'other',
    category: e.category,
    level: e.level,
    ...(e.force ? { force: e.force } : {}),
    ...(e.mechanic ? { mechanic: e.mechanic } : {}),
    primary: e.primaryMuscles,
    secondary: e.secondaryMuscles ?? [],
    steps: e.instructions,
    tips: [],
    mistakes: [],
    aliases: plain.toLowerCase() !== e.name.toLowerCase() ? [plain] : [],
    riskTags: [],
  })
}
out.sort((a, b) => a.name.localeCompare(b.name))
writeFileSync(new URL('../src/data/library.json', import.meta.url), JSON.stringify(out))
console.log(`wrote ${out.length} exercises`)
