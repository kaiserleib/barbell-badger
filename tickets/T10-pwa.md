# T10 — PWA, icon, theme and store text
Status: done
Wave: 2 · Depends on: T01–T08

## Goal
The app installs to a home screen as Barbell Badger with Brick's face as its icon, the theme color matches, and the README and store text describe a workout log instead of an arcade game. Nothing is deployed or published.

## Owns
`tools/pwa/**`, `index.html`, `game.config.json` (theme color only), `capacitor.config.ts` (theme color only), `public/**`, `store/**`, `README.md`, `tests/pwa.test.ts`.

## Read first
`docs/art-direction.md` → "App icon", "Palette"; `tools/pwa/icons.ts`; `store/`; `docs/brief.md`.

## Requirements
1. Icons from `brick_face` on `VOID.void`, with a maskable variant inside the 80% safe zone; check them in the gallery or by building.
2. Theme color `#0d0221` everywhere the art direction lists.
3. `README.md`: what the app is, how to run it, the programs it supports, that nothing leaves the phone.
4. `store/`: listing text for a later store release (name, subtitle, description, keywords, privacy answers: no data collected). Don't submit anything.
5. The service worker caches the app shell so it works offline after the first load.

## Tests
`tests/pwa.test.ts` still passes (update it for the new icon source).

## Acceptance criteria
- [x] `npm run build` emits icons and a manifest named Barbell Badger
- [x] README and store text written
- [x] build, test, lint pass; committed

## Out of scope
Deploying, GitHub Pages, native shells, submitting to stores.

## Contracts touched
None.

## Contract changes
None. Every change is inside the Owns paths; `game.config.json` and `capacitor.config.ts` already had `#0d0221` and were left as they were.

## Notes
What was built:
- **Icon** (`tools/pwa/icons.ts`, `renderScene`): `brick_face` at 2× centred on `VOID.void`, on a plate-like `VOID.indigo` disc with a `VOID.grid` rim. The scaffold's stars are gone. My call: without the disc, Brick's near-black outline and ears vanish into `#0d0221` at launcher sizes; with it the silhouette reads, and at 32 px the sweatband is still a solid red bar. The maskable variant is the same scene inset to 80% (the existing margin), and every non-background pixel sits inside the 40% safe circle (tested). Native assets (`renderNativeAsset`, `CAP_ASSETS=1`) pick up the new scene unchanged. Checked by building and looking at `dist/icons/*.png` (512, 192, maskable 512, favicon 32 blown up 8×) and a rendered splash and round launcher.
- **Theme color**: `#0d0221` was already in `game.config.json`, `index.html`, the manifest and `capacitor.config.ts`, and `tests/pwa.test.ts` already guards them. The page's `body` background stays `#000` because it matches the engine's `LETTERBOX_COLOR` (not mine to change).
- **Manifest and index.html**: workout-log description (also as a `<meta name="description">`), categories `health`, `fitness`, `sports` instead of `games`. `short_name` stays "Barbell Badger" (14 characters; iOS and some Android launchers may truncate it under the icon; a shorter one like "Badger" is the user's call).
- **Privacy page** (`public/privacy.html`): rewritten for a workout log (log, program, weights, streak and settings stay on the device; no purchases; no HealthKit), effective 9 December 2026. Same contact address as before.
- **README**: what the app is, the five programs and how each progresses, nothing leaves the phone, how to run it, controls, layout. No em dashes.
- **Store text** (`store/listing.md`): name, subtitle, Play short description, promotional text, keywords, description, review notes, privacy answers (Data Not Collected / no data collected or shared), age rating answers, screenshot plan. My calls: free with no purchases; App Store Health & Fitness with Sports secondary; Play target audience 18+; keywords avoid other apps' and authors' trademarks ("stronglifts", "wendler") per App Review 2.3.7. Nothing was submitted.
- **Service worker**: `tools/pwa/sw.js` and the plugin already precache the app shell (index, manifest, icons, the entry chunk and its static imports) and serve it cache-first, falling back to the cached index for navigations. Unchanged; I confirmed the built `dist/sw.js` lists the entry, `flow`, `audio` and `preload-helper` chunks, and that the only dynamic import from the entry is the native-only Capacitor chunk, so the web build needs nothing outside the precache.
- **Tests** (`tests/pwa.test.ts`, 8 new): maskable safe circle; sweatband visible at 32 px; manifest description; `entryFiles` keeps lazy and tool-page chunks out of the precache; the real `sw.js` run against fake Cache Storage and fetch (install, stale cache cleanup, offline launch with query strings, cached assets, other origins and POSTs untouched, network-first for other pages with the shell as offline fallback); store listing fields within their limits, no template blanks, comma-only keywords, name matches `game.config.json`.

Not verified: no browser here, so the icon was never seen on a real home screen or under a real launcher mask, and the service worker never ran in a browser; offline behaviour is covered only by the fake-environment test above and by reading the emitted `dist/sw.js`.

Follow-ups (outside my paths):
- `tools/release/asc-listing.mjs` still sets the scaffold's Games / Action / Casual categories and should be switched to Health & Fitness before it is ever run (noted at the top of `store/listing.md`).
- `docs/art-direction.md` → "App icon" could mention the indigo disc behind the face.
- `docs/mobile.md` → manifest bullet could say the categories are health and fitness.
- `tools/release/screenshots.mjs` is T09's; `store/listing.md` → Screenshots lists the shots `docs/design.md` names.
