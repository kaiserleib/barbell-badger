# T09 — Integration, e2e and screenshots
Status: done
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
- [x] A new user can go from install to a logged workout without a dead end (headless, through the real scenes and router: `src/scenes/session.test.ts`; not in a browser)
- [x] Every screen fits at 400 and 520 (headless: every item and line of text measured on every frame of the sessions, on every day of every program; not looked at)
- [ ] e2e written, **not run**: no browser is installed here and none may be installed. Type-checked only.
- [x] build, test, lint pass; committed

## Out of scope
PWA and icons (T10).

## Contracts touched
May fix anything; list it.

## Contract changes
- **Dev hooks (additive):** `window.__scene.streak()` returns `attendanceNow().streak`, the number home shows, so e2e can check "home shows streak 1" through `__scene` alone. `src/main.ts`, documented in `docs/tech-stack.md` → "Dev hooks".
- **`summarize` (`src/lift/workout.ts`)** prints "BW" for a weight of 0 ("3×10 BW"), as the wave notes asked; home was its only caller and swapped it itself, so `liftSummary` in `src/scenes/home.ts` now just calls it. Display only: no progression rule or program changed, and `docs/balance.md` doesn't use it (its test still passes). Test added in `src/lift/engine.test.ts`.
- **Dead scaffold leftovers removed:** `Loop.hitstop()` (`src/engine/loop.ts` and its test), `Layout.playfieldOffsetY` (`src/engine/display.ts` and its assertions in `display.test.ts`; the stale line in `docs/tech-stack.md`), and `src/art/icons.sprites.ts` (`icon_life`, `icon_pause`; its import in `src/art/index.ts`; the row in `docs/art-direction.md`). `PLAYFIELD_H` stays: it is the buffer's minimum height.
- **Owned screens, exports changed:** `HistoryScene.ts`: `entryVerdict` now returns `SetsOutcome` (same three values, computed by `setsOutcome` from `resultsModel.ts`), `entryLifts(e, maxW)` takes a width in px (was a character count), new `VERDICT_MARK`. `EntryOverlay.ts`: `entryLines` returns `EntryLine` (new `right`/`rightColor` for change lines), new `linesHeight`, `setText`, `entryWhen`. `EntryData`, `LiftPickerData` and `SlotData` unchanged.
- **Gallery outside Owns:** `tools/sections/settings.ts` (T06's) swaps its save back in before each frame, per the wave notes. The other sections were read and left: Home, Programs and Weight read the save only on enter, Results never, Workout already swaps.
- **Docs and housekeeping (from the wave notes):** `docs/design.md`, `docs/mobile.md`, `docs/tech-stack.md`, `docs/art-direction.md`, `tickets/TEMPLATE.md`, `.gitignore` (the `tools/ads` / `store/ads/` lines). Details in Notes.

## Notes

### What was built
- **The five early screens, reviewed against the design and the wave-1 screens:**
  - `HistoryScene`: header taps now follow ProgramScene's rule (only the back arrow above the list; rows scrolled under the header can't be tapped). It drew every row each frame and looked each one up with `find` over the whole log (quadratic, and the log holds up to 2000), so it now draws only the rows in view from a map. The verdict mark uses results' `setsOutcome` and colors (+ mint, × pink, - dim; was cyan). The lifts line fits by measured width and names as many lifts as fit with a count of the rest ("SQUAT, BENCH PRESS +6") instead of falling back to "8 LIFTS" at 30 characters.
  - `EntryOverlay`: the body cut long workouts off at "+{n} MORE" (an 8-lift custom day lost half its sets at 400 px); it now scrolls (drag in the body, up/down keys), with a scroll bar. CLOSE and DELETE sit side by side under it (left/right moves between them). Change lines reuse results' `changeLines`: same wording ("185 → 190 LB"), same colors, one line per track, "BW" for 0 (it printed "0" and "↑ 185→190"). Lift names are ITEM like every other screen; sets are white when made, pink when short, dim "185×-" when empty; sets wrap by measured width. The date line has the year ("DEC 9 2026  18:05"). The title drops to scale 1 by measured width, as the weight overlay does.
  - `CustomScene`: **data-loss fix.** SAVE on the routine being run called `updateCustom`, which drops the workout in progress, without asking, and did so even when nothing had changed (the button read SAVED). Now: unchanged → home with nothing written; changed with a custom workout in progress → "SAVE?" / "THE WORKOUT IN PROGRESS" / "IS DROPPED. HISTORY STAYS." / SAVE / CANCEL (the wording of start weights' SWITCH?). The button reads SAVE whenever custom isn't the program yet (it read SAVED for a new user who had changed nothing, though pressing it goes on to start weights). A double tap can't save twice.
  - `SlotOverlay`: a tap on a row only focuses it, as on start weights (it stepped the value up; the − and + buttons beside it do that). The title size is chosen by measured width.
  - `LiftPickerOverlay`: no change needed.
- **`src/scenes/session.test.ts` (committed):** whole sessions through the real scenes and the real `flow`, with a fake canvas and a renderer that records text, at h 400 and 520. Fresh install → PICK A PROGRAM → 5×5 → START → START → a tap on all 15 circles (dragging the list where needed) → FINISH (no question) → results ("45 → 50 LB", streak 1) → home (streak 1, WORKOUT B) → history → the entry → back. `lifting` → RESUME → FINISH → the FINISH? question → results (SKIPPED) → history lists it first → delete the oldest entry through its confirm. A custom routine: picker, slot editor, SAVE → start weights → START → the workout → the weight overlay → home, then the SAVE? question both ways. Settings, program list, change weights and history by their back arrows and Esc. Every day of every built-in program and an 8-lift, 10-set custom day: home → workout (last set marked) → finish → results → history entry. Home on every crafted save. On every frame it checks every text run and title for width, every glyph exists in its font, every item is on screen (or in a list that scrolls) and at least 22 px tall, and, for a screen alone that doesn't scroll, every text inside the height. Nothing failed after the fixes above.
- **e2e (`e2e/smoke.spec.ts`, `e2e/helpers.ts`), through `window.__scene` only:** boot to HomeScene with no console errors; `?save=fresh&h=400` and `&h=520`: pick 5×5 → START → mark every set (a CDP touch drag scrolls the list when a circle is under the footer) → FINISH → results → home, `__scene.streak()` is 1 → history has one row → entry → back; `?save=lifting`: history has 30 rows → RESUME → FINISH → ConfirmOverlay → FINISH → results → home → history has 31 rows, the new one first. Run with `E2E_PORT=5159 npm run e2e` once Chromium is installed (`npx playwright install chromium`, which needs the user's yes).
- **`tools/release/screenshots.mjs`:** the five shots in `docs/design.md` → "Dev moments": `1-home` (`all`), `2-workout` (`lifting`, RESUME), `3-results` (`lifting`, every set marked by taps, then FINISH: a clean workout rather than a page of SKIPPED), `4-history` (`all`), `5-asleep`. No autopilot, `?t`, `?god` or `__game`. Not run.
- **Gallery:** `tools/sections/history.ts` (the list on `all` at 400 and 520, the empty list, an entry with a missed rep, a long custom entry that scrolls), `tools/sections/custom.ts` (the default routine, a three-day routine at 400 and 520, the lift picker, the slot editor on a range), and `tools/sections/menus.ts` rewritten to show the shared ConfirmOverlay as the screens ask it (it drew a Home without `enter` and a Settings that have their own sections now). All three swap their own save in before each frame. A throwaway headless run (not committed) rendered and animated every gallery section for 200 frames with no error.
- **Docs:** `design.md`: the plate example (185 on a 45 bar is "185: 45 25"), the "PLATES PER SIDE" caption, counted plates; the calls wave 1 made: T02's "AT" for "@" and ramp runs, T05's SAVE on the current program (only changed lifts, rotation kept, never asks SWITCH?), T06's 15 s steps on all rests; History and the custom editor now described as built. `mobile.md`: the stick, HUD, `?debug`/`?god`/`?t`/`?sandbox`/`?perf`, pause-menu, sim-bot and ad-creative lines replaced with this app's equivalents. `TEMPLATE.md`: the old contracts (`src/sim`, `GameModule`, events, `createHeadlessGame`) replaced with this app's.

### What was not verified
- **No browser.** None is installed here and none may be installed, so nothing was looked at, heard or touched: no pixels, colors, sprites, animation, sound or haptics, at any height. The e2e test and the screenshot script were written and type-checked (and the script syntax-checked) but **never run**. The dev server on port 5109 was started and its whole module graph fetched (`/src/main.ts` and `/tools/gallery.ts`, 108 modules, all 200) and stopped; no page was rendered.
- The headless checks measure text with the real bitmap-font metrics, but can't see overlap between things drawn in the same place, clipping that hides something it shouldn't, or whether a screen looks right.

### Calls made while the user was away
- The workout's weight buttons are 18 px tall in the design (76×18) against the tickets' 22 px rule; left as designed (the hit test grows every target to 44 CSS px). Set circles shrink to 15 px by design too. The session test exempts exactly these two.
- The entry overlay scrolls rather than truncating; on a keyboard up/down scroll it, so CLOSE and DELETE moved side by side.
- History keeps "+", "×", "-" as its marks (made, short, skipped) in results' colors.
- The streak dev hook was the smallest way to meet "home shows streak 1" through `__scene` only; the streak itself is drawn as big text that no hook can read.

### Human-judgment checks for the user (need a phone)
1. Does one tap per circle feel right: circle size at 5 sets (30 px) and at 8–10 sets (18–15 px), the pop, the light haptic, and that a drag on the list never marks a set?
2. Are Brick's lines funny and fond rather than mean, and is the workout chatter paced right (one line per 1.5 s at most)? Read a few of each mood on home (`?save=` fresh, all, late, asleep), the workout and results.
3. Rest defaults: easy 90 s, hard 180 s, failed 300 s. Right for 5×5 at working weights? Is the `rest_done` sound audible in a loud gym, and is the +120 s `restLong` nudge welcome?
4. Home on every `?save=` at `?h=400` and `?h=520`; `?save=lifting` workout scrolling on Madcow and an 8-lift custom day; the weight overlay from the workout's weight button; results after FINISH (count-up, cheer, blink); both program screens; settings; history and an entry (the gallery's History and Custom routine sections show the new ones).
5. Readability on a phone at arm's length on a gym floor: the small font for schemes and sets, dim text on the starry backdrop.
6. History: are "+ × -" clear enough, or should the row say MADE / SHORT / SKIPPED?
7. The custom editor: is it clear that a lift's row opens its editor, and that SAVE on the running routine drops the workout in progress?
8. Store screenshots: run `npx vite --port 5141` and `node tools/release/screenshots.mjs`, then judge the five shots.

### Open questions (engine and content: not changed, waiting for the user's call)
1. **Kilograms progress about 10% faster than pounds** (T08): `incIn` halves the pound increment, but 2.5 kg is 5.51 lb. A perfect year of 5×5 squats ends at 410 kg (904 lb) against 825 lb.
2. **Madcow's heavy day uses the `none` rule** (T08), so a missed Monday top set never counts; the realistic lifter's top drifts up to 7.4% over its true 5RM until Friday's triple fails. Probably a "missed Monday counts as a fail" rule, not a rule swap (which would double the weekly increase).
3. **A 10% deload rounds to one step or nothing at light weights** (T08): under about 75 lb it is one 5 lb step (or 10 lb at a tie), and nothing at the bar; the realistic 5×5 squat deloads 30 times a year in a 5–6 workout loop.
4. **5/3/1's `cycle` rule sets `short` on any missed set** (T08); the design says only an AMRAP below its minimum.
5. **The 33 lb bar leaves weights plates can't make** (T03): `roundWeight` rounds to multiples of the step, not to bar + k × step, so 135 on a 33 bar leaves 1 lb a side; the overlay shows it in pink but the engine keeps prescribing it.
6. **No music plays anywhere** (T07): nothing requests a song, and `musicVolume` defaults to 0, so the MUSIC row does nothing audible. Play `theme` somewhere, or drop the row?
7. Smaller ones from wave 1: results shows a track that moved twice in one custom workout as its last change ("140 → 145" when the day started at 135; T04); changing BAR or SMALLEST PLATE doesn't re-round stored weights (T06); Android Back on home does nothing (`App.exitApp()` there?).
