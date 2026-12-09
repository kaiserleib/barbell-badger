# T06 — Settings for the gym
Status: done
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
- [x] Switching to KG converts the stored weights and the workout in progress (`?save=lifting`): unit-tested on the `lifting` save (tracks and the open workout's sets convert, bar and plate reset to 20 kg / 1.25 kg). Not seen in a browser.
- [ ] Rest times change and are used by the next set's clock: the rows change and save `restEasy`/`restHard`/`restFail` (tested), and a test shows `restFor` with the new settings returns the new time. The workout screen is still a stub, so reading them at tap time is T02's; not verifiable here.
- [x] RESET erases the log and keeps the unit: tested (`eraseProgress` keeps every setting, the unit included).
- [x] Fits or scrolls at `?h=400`; gallery section added (`tools/sections/settings.ts`). By layout numbers the panel is 356 px tall, so it fits at 400 (top 22) and 520 without scrolling; below that the rows scroll. Checked in a throwaway test, not by eye.
- [x] build, test, lint pass; committed

## Out of scope
Theme, language, notifications.

## Contracts touched
Reads `src/meta`; edits `src/ui/settings.ts`.

## Contract changes
None to the contract files. `src/ui/settings.ts` (owned) changed: `SliderKey` lost `stickOpacity` and `SLIDERS` lost the STICK slider; `snapSetting`/`stepSetting` now take any `Range` (`SliderDef` extends it, so existing callers are unchanged). New exports from `src/ui`: `Range`, `BAR_OPTIONS`, `PLATE_OPTIONS`, `stepCycle`, `RestKey`, `RestDef`, `RESTS`, `restDef`, `gymStep`, `eraseProgress`. `src/meta` untouched: `normalizeSettings` already allows rests of 15 to 900 s and every bar and plate on offer.

## Notes
- Rows, top to bottom: UNITS, BAR, SMALLEST PLATE, EASY REST, HARD REST, FAILED REST, MUSIC, SFX, HAPTICS, PRIVACY POLICY, RESET PROGRESS, DONE. Focus opens on UNITS.
- Cycling rows take left/right; a tap on the right half steps up, left half down; Enter steps up. The focused cycling row shows its value as `< 45 LB >` as a hint. UNITS and HAPTICS toggle whichever way.
- BAR and SMALLEST PLATE cycle lightest to heaviest and wrap at both ends. A saved value that isn't on offer (an older 40 lb bar, a 0.25 plate) steps to the nearest entry in that direction.
- Rest times step by 15 s (the design gives 15 s only for EASY; I used it for HARD and FAILED too) and stop at their bounds rather than wrap, since both halves of the row are there to go back. A saved value off the grid moves to the next grid line; one above the row's top (the save allows 900 s) steps down to the top.
- Changing BAR or SMALLEST PLATE does not re-round weights already stored; only UNITS converts (via `setUnit`). Follow-up for T09/T02 if lighter bars should lift the floor of barbell lifts now in the log.
- RESET opens the shared `ConfirmOverlay` via `flow.confirm` with the design's wording (ERASE? / YOUR LOG, PROGRAM AND WEIGHTS. / SETTINGS STAY. / ERASE / KEEP IT; focus on KEEP IT). On ERASE the panel title shows PROGRESS ERASED for 2.5 s. `eraseProgress` snapshots settings, calls `resetSave`, then restores them; the restore is a normal debounced write after `resetSave`'s immediate one.
- Scrolling uses `Scroller`: the title stays fixed, the rows and DONE scroll under it, presses outside the row view are ignored, and keyboard focus scrolls the row into view. A thin bar on the right shows when it scrolls.
- No browser here (none installed, and none may be installed), so nothing was looked at: not the panel, not `?h=400`/`?h=520`, not the gallery section, not the dev server on port 5106 or e2e on 5156. Behaviour was checked with unit tests plus a throwaway (uncommitted) test that drove the overlay's layout and pointer handling: tap halves, keyboard steps, UNITS converting the `lifting` workout (265 lb set to 120 kg), the RESET confirm data and erase, and scrolling at a short height.
- `src/input/settings.ts` still carries `stickOpacity` for the stick, and `Settings` still has the stick fields; retiring those is T07's.
