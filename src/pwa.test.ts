import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { requestPersistentStorage } from './persist'

const root = resolve(__dirname, '..')
const dist = join(root, 'dist')

// The build checks need a fresh `dist/`; they are skipped in the normal suite so the
// suite never runs a build. Run them with `npm run test:pwa` (or PWA_BUILD_TEST=1).
const runBuildChecks = Boolean(process.env.PWA_BUILD_TEST)

describe.skipIf(!runBuildChecks)('PWA build output', () => {
  it('has a built dist/ (run npm run build first)', () => {
    expect(existsSync(join(dist, 'manifest.webmanifest'))).toBe(true)
  })

  it('emits a valid manifest', () => {
    const m = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'))
    expect(m.name).toBe('Gym Tracker')
    expect(m.short_name).toBe('Gym')
    expect(m.display).toBe('standalone')
    expect(m.background_color).toBe('#0a0a0d')
    expect(m.theme_color).toBe('#0a0a0d')
    expect(m.start_url).toBe('./')
    expect(m.scope).toBe('./')
    const sizes = m.icons.map((i: { sizes: string }) => i.sizes)
    expect(sizes).toContain('192x192')
    expect(sizes).toContain('512x512')
    expect(m.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true)
  })

  it('emits a service worker and links the manifest', () => {
    expect(existsSync(join(dist, 'sw.js'))).toBe(true)
    const html = readFileSync(join(dist, 'index.html'), 'utf8')
    expect(html).toMatch(/rel="manifest"/)
    expect(html).toContain('manifest.webmanifest')
  })

  it('has the Content-Security-Policy meta tag as the first element in head', () => {
    const html = readFileSync(join(dist, 'index.html'), 'utf8')
    expect(html).toMatch(/<head>\s*<meta http-equiv="Content-Security-Policy"/)
    expect(html).toContain("default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob: https://tile.openstreetmap.org;")
    expect(html).toContain("object-src 'none'; base-uri 'self'; form-action 'none'")
  })

  it('uses relative asset paths so it works under any sub-path', () => {
    const html = readFileSync(join(dist, 'index.html'), 'utf8')
    expect(html).not.toMatch(/(src|href)="\/(?!\/)/)
  })
})

describe('requestPersistentStorage', () => {
  it('does not throw when navigator.storage is undefined', async () => {
    await expect(requestPersistentStorage(undefined)).resolves.toBeUndefined()
    await expect(requestPersistentStorage({} as StorageManager)).resolves.toBeUndefined()
  })

  it('swallows rejections', async () => {
    const storage = { persist: () => Promise.reject(new Error('no')) } as unknown as StorageManager
    await expect(requestPersistentStorage(storage)).resolves.toBeUndefined()
  })

  it('calls persist when available', async () => {
    let called = false
    const storage = { persist: async () => ((called = true), true) } as unknown as StorageManager
    await requestPersistentStorage(storage)
    expect(called).toBe(true)
  })
})
