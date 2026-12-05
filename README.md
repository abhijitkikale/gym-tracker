# Gym Tracker

An offline-first gym, food and health tracking app (React + TypeScript + Vite), installable as a PWA. Your data stays on each phone, in the browser's local database (IndexedDB). Nothing is sent to a server.

Version rules: see [docs/versioning.md](docs/versioning.md).

## Run it

```
npm install
npm run dev      # development server
npm test         # run the test suite (does not build)
npm run test:pwa # build, then check the dist/ output (manifest, service worker, relative paths)
npm run build    # production build into dist/ (works under any sub-path)
npm run preview  # serve the production build locally
```

The `dist/` folder is a static site and can be hosted anywhere (asset paths are relative). `.github/workflows/deploy.yml` publishes it to GitHub Pages on push to `main`; it only works after the repo is pushed to GitHub and Pages is enabled (Settings > Pages > Source: GitHub Actions).

## Install on your phone

Open the deployed URL once while online, then:

- **Samsung S24 (Chrome):** open the site, tap the Chrome menu (three dots), then **Install app** (or Add to Home screen).
- **iPhone 12 Pro Max:** it must be **Safari**. Open the site, tap **Share**, then **Add to Home Screen**.

## Phone test checklist

- [ ] Voice entry works (needs an internet connection).
- [ ] Rep counter counts reps out loud.
- [ ] After the first load, the app launches with airplane mode on.
- [ ] Export a backup, then restore it.
- [ ] Data is still there after fully closing and reopening the app.

## Bluetooth scale

Body > **Weigh with scale** reads a QN-Scale (Qingniu) Bluetooth scale and saves the weight in kg. Nothing leaves the phone and nothing is stored except the reading you save. Typing a weight by hand always works.

- **Android Chrome** works, but the page must be served over HTTPS (or localhost).
- **iPhone Safari does not support Web Bluetooth.** Use the free **Bluefy** browser, or type the weight.
- Step on the scale first to wake it, tap **Weigh with scale**, tap **Connect to scale** and pick **QN-Scale** (use **Pick another scale** if it is not listed). Step on, stand still until it shows **Stable**, then tap **Save**. A reading is never saved automatically.
- The app disconnects from the scale after a stable reading, when you close the panel, and whenever the page is hidden or closed (a scale left connected keeps looping until its batteries are removed).
- The Bluetooth code could not be tested in jsdom (only against mocks), so it needs a check against the real scale after deploying.

## Backups and privacy

Data lives only on the phone you entered it on; the two phones do not sync. Back up regularly (More > Backup): clearing browser data or uninstalling erases all readings.
