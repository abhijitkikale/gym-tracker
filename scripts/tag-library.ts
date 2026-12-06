// Usage: npx vite-node scripts/tag-library.ts
// Applies deriveRiskTags to src/data/library.json. Run after build-library.mjs.
import { readFileSync, writeFileSync } from 'node:fs'
import { deriveRiskTags } from '../src/data/precautions'

const path = new URL('../src/data/library.json', import.meta.url)
const lib = JSON.parse(readFileSync(path, 'utf8'))
for (const e of lib) e.riskTags = deriveRiskTags(e)
writeFileSync(path, JSON.stringify(lib))
console.log(`tagged ${lib.filter((e: { riskTags: string[] }) => e.riskTags.length).length} of ${lib.length}`)
