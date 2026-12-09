# T03 — Weight overlay and plates
Status: done
Wave: 1 · Depends on: T00 · Blocks: T09

## Goal
Tap a lift's weight during a workout to change it, for today only or from now on, and see what plates go on each side of the bar.

## Owns
`src/scenes/WeightOverlay.ts` (replace the stub), `src/scenes/weightModel.ts` and `src/scenes/weightModel.test.ts`, `tools/sections/weight.ts`.

## Read first
`docs/design.md` → "Weight"; `src/lift/units.ts` (`platesPerSide`, `stepFor`, `roundWeight`, `fmtWeight`), `src/lift/engine.ts` (`prescribe`, `trackOf`), `src/lift/workout.ts` (`withTrackWeight`), `src/meta/index.ts` (`openWorkout`, `saveWorkout`, `setTrackWeight`, `trackStates`, `currentProgram`, `gear`, `getSettings`), `src/lift/library.ts` (`liftById` for equipment), `src/scenes/SettingsOverlay.ts` for the overlay style.

## Requirements
1. Data `{ lift }`; layout, ids (`minus10`, `minus`, `plus`, `plus10`, `today`, `always`, `cancel`) and labels per the design. The value row also takes left/right (make it an adjustable item `value`).
2. `weightModel.ts` (pure): the basis label; stepping with the floor (0, or the bar for barbells); the distinct set weights the lift would get from a value (prescribe the slot with `{ ...state, weight: value }`); the plate lines and "+n OFF" remainders; "EMPTY BAR".
3. TODAY ONLY re-prescribes with a temporary state and saves the workout; FROM NOW ON also stores the track weight with `setTrackWeight`. Both keep the marks (`withTrackWeight` does). Then close.
4. Esc and CANCEL close without changes.

## Tests
`weightModel.test.ts`: 185 lb with a 45 bar → 45, 25, 10, 2.5 per side... (check with `platesPerSide`); a Madcow ramp's distinct weights; kg plates; a dumbbell lift shows no plates; the floor at the bar; 5/3/1 basis "TRAINING MAX".

## Acceptance criteria
- [ ] From `?save=lifting`, the squat's weight opens the overlay with its plates. *Not ticked:* the weight button belongs to T02's `WorkoutScene` (still the stub on this branch), and no browser is available here. The overlay half is checked headless: from the `lifting` save, `weightContext(0)` is the squat, and the scene drawn into a recording renderer shows the squat's plate line.
- [x] TODAY ONLY changes this workout's sets and not the stored track; FROM NOW ON changes both (unit tests, through `applyWeight` and through taps on the scene)
- [x] Marked sets stay marked after a change (unit tests: the two marked squat sets keep their `done`)
- [x] kg works (unit test switches with `setUnit('kg')`, the call T06's UNITS row makes, then steps and stores in kg; not tried through the settings screen)
- [x] gallery section added (`tools/sections/weight.ts`, not looked at: no browser); build, test, lint pass; committed

## Out of scope
A plate calculator outside a workout (out of scope for the release).

## Contracts touched
Reads `src/lift`, `src/meta`, `flow`.

## Contract changes
None. `WeightData` stays where T00 put it (`WeightOverlay.ts`). New exports, all in owned files: `weightContext`, `applyWeight` and `WeightContext` from `WeightOverlay.ts`, and the helpers in `weightModel.ts`.

## Notes
**Built.** `WeightOverlay` per the design: panel x 12, w 216, centred; the lift's name (scale 2, or 1 when it won't fit), the basis, the value at scale 3 in gold with the unit beside it (item `value`, adjustable with left/right, focused on open), the four step buttons 44×24 (`minus10`, `minus`, `plus`, `plus10`, labelled "-10 -5 +5 +10" in lb and "-5 -2.5 +2.5 +5" in kg), then the plate lines (barbell lifts only), then TODAY ONLY and FROM NOW ON side by side and CANCEL under them. Esc and CANCEL close without touching the save. An overlay opened for a lift that isn't in the workout closes itself at once. `weightModel.ts` holds the arithmetic; `applyWeight(lift, value, always)` in the overlay does the save writes, so both are tested.

**Calls I made (the user was away):**
- **The ticket's plate example is wrong.** 185 lb on a 45 bar is 70 a side: `45 25`, not `45 25 10 2.5` (that adds up to 210). And since `PLATES.lb` has 35s, 210 comes out `45 35 2.5`. The tests check against `platesPerSide` as the ticket asks. `docs/design.md` has the same example ("185: 45 25 10 2.5"); I didn't edit the design doc (outside Owns). T09 or the coordinator may want to fix it.
- **The opening value.** The design says the value starts at the track's stored weight. After a TODAY ONLY change, that would reopen on a number that isn't on the bar. So `startValue` opens on the stored weight unless today's sets differ from what it prescribes. In that case it opens on the value that gives today's sets (for a ramp or wave, the nearest value that reproduces them), and on the stored weight if none does. In the normal case this is exactly the design.
- **Stepping snaps to the grid.** A press lands on a multiple of `stepFor(smallest)`, toward where it started (137.5 +5 → 140, −5 → 135), so a weight left off the grid by a settings change gets back on it. Never under the bar for a barbell, or 0 otherwise.
- **"+n OFF" is per side**, like the rest of the line (it is `platesPerSide`'s `rest`).
- **Runs of three or more of the same plate are counted:** "495: 45×5", "45×4 10". A heavy pull wouldn't fit the panel otherwise. A test walks every weight up to 1000 lb and 450 kg and checks the line fits.
- **A "PLATES PER SIDE" caption** (small, dim) heads the plate lines, because a bare "185: 45 25" doesn't say it is one side.
- **Lines are lightest first**, one per distinct weight. Madcow's medium-day back-off repeats a ramp weight and is listed once.
- **The plate block's height is reserved** from the number of sets (at most 6 lines plus "+n MORE"), so the buttons under it don't move when rounding merges two weights.
- TODAY ONLY uses the value as shown. FROM NOW ON goes through `setTrackWeight`, which rounds, and the workout is then re-prescribed from the state it returns.

**Engine quirk, not fixed (outside Owns):** `roundWeight` rounds to multiples of the step, not to bar + k × step. With the 33 lb bar, a stored barbell weight is usually something plates can't make exactly (135 on a 33 bar leaves 1 lb a side). The overlay shows the leftover in pink as designed, but the engine keeps prescribing those weights. Worth a look in T09.

**Follow-ups for T02 and T09:**
- `SceneManager.pop()` calls nothing on the scene underneath. `WorkoutScene` has to re-read `getSave().progress.workout` after the overlay closes (each frame, or by watching `onSaveChange`), or it will keep drawing the old weights.
- The weight button calls `flow.weight({ lift: i })`, with `i` the index into `workout.lifts`.

**Not verified:** no browser here, so I haven't seen any of this drawn. Not seen: the overlay itself, how the value and unit line up at scale 3, the gallery section, `?h=400` and `?h=520`, and the dev server on 5103. What is checked instead: a headless test draws the scene into a renderer that records text, at heights 400 and 520. It checks that every item lies inside the panel and on screen and is at least 22 px tall, and that the expected labels and plate line are drawn. It also drives taps, left/right and Esc through the scene's own input handlers.
