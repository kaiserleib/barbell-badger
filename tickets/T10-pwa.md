# T10 — PWA, icon, theme and store text
Status: todo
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
- [ ] `npm run build` emits icons and a manifest named Barbell Badger
- [ ] README and store text written
- [ ] build, test, lint pass; committed

## Out of scope
Deploying, GitHub Pages, native shells, submitting to stores.

## Contracts touched
None.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
