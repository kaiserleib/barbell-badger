# T06 — Settings for the gym
Status: todo
Wave: 1 · Depends on: T00 · Blocks: T09

## Goal
Settings that matter to a lifter: units, the bar, the smallest plate, rest times, sound, haptics, and reset. The scaffold's stick slider goes.

## Owns
`src/scenes/SettingsOverlay.ts`, `src/ui/settings.ts`, the settings part of `src/ui/ui.test.ts`, `tools/sections/settings.ts`.

## Read first
`docs/design.md` → "Settings"; the current `SettingsOverlay.ts`; `src/meta/index.ts` (`setUnit`, `updateSettings`, `getSettings`, `resetSave`), `src/meta/schema.ts` (`Settings`, `normalizeSettings` and its bounds), `src/scenes/common.ts` (`Scroller`, `clock`).

## Requirements
1. Rows, values and writes exactly as the design's table. Cycling rows (UNITS, BAR, SMALLEST PLATE, rest times) are adjustable: left/right and tap step through values; tap on the right half steps up, on the left half down.
2. UNITS uses `setUnit` (it converts every weight and resets bar and plate to the unit's defaults). BAR and SMALLEST PLATE offer the values for the current unit only.
3. Remove the stick row and its slider definition; keep MUSIC and SFX sliders.
4. RESET PROGRESS asks with the design's wording and keeps settings.
5. The panel scrolls when taller than the screen (`Scroller`); check `?h=400`.
6. If `normalizeSettings` clamps a value you need (rest ranges), report it as a contract change rather than editing `src/meta`.

## Tests
`ui.test.ts` settings: the value lists per unit, stepping and wrapping, rest time bounds, no `stickOpacity` slider.

## Acceptance criteria
- [ ] Switching to KG converts the stored weights and the workout in progress (`?save=lifting`)
- [ ] Rest times change and are used by the next set's clock
- [ ] RESET erases the log and keeps the unit
- [ ] Fits or scrolls at `?h=400`; gallery section added
- [ ] build, test, lint pass; committed

## Out of scope
Theme, language, notifications.

## Contracts touched
Reads `src/meta`; edits `src/ui/settings.ts`.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
