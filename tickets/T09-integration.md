# T09 — Integration, e2e and screenshots
Status: todo
Wave: 2 · Depends on: T01–T08

## Goal
The app works as one thing: a full session from a fresh install to a logged workout, every screen reachable and fitting, the screens written before tickets reviewed against the design, an e2e test that proves it, and store screenshot tooling pointed at the right screens.

## Owns
`src/scenes/HistoryScene.ts`, `EntryOverlay.ts`, `CustomScene.ts`, `LiftPickerOverlay.ts`, `SlotOverlay.ts`, `editors.test.ts`, `e2e/**`, `tools/release/screenshots.mjs`, `tools/sections/menus.ts`, `tools/sections/history.ts`, `tools/sections/custom.ts`, and small fixes anywhere that only show up when everything runs together (list each in Contract changes).

## Read first
`docs/design.md` (all), `tickets/WAVE2-NOTES.md`, every wave-1 ticket's Notes.

## Requirements
1. Review the five early screens against `docs/design.md` and the wave-1 screens' conventions (header, back arrow, scrolling, fonts, sizes); fix what differs.
2. `e2e/smoke.spec.ts` and `e2e/helpers.ts` for this app: boot to `HomeScene` with no console errors; `?save=fresh` → pick 5×5 → START → mark every set → FINISH → results → home shows streak 1; `?save=lifting` → resume and finish with empty sets (the question appears); history lists the new entry. Use `window.__scene` only.
3. `tools/release/screenshots.mjs`: the five shots listed in `docs/design.md` → "Dev moments".
4. A full session in a browser at 400 and 520 px tall (if a browser is available; if not, say so plainly in Notes and rely on e2e).
5. Notes: a list of human-judgment checks for the user (does the circle tap feel right, are Brick's lines funny, rest defaults).

## Tests
e2e as above (if browsers are installed; otherwise write it and say it was not run); unit tests for any model code touched.

## Acceptance criteria
- [ ] A new user can go from install to a logged workout without a dead end
- [ ] Every screen fits at 400 and 520
- [ ] e2e written (and passing, if it could run)
- [ ] build, test, lint pass; committed

## Out of scope
PWA and icons (T10).

## Contracts touched
May fix anything; list it.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
