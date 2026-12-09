# T03 — Weight overlay and plates
Status: todo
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
- [ ] From `?save=lifting`, the squat's weight opens the overlay with its plates
- [ ] TODAY ONLY changes this workout's sets and not the stored track; FROM NOW ON changes both
- [ ] Marked sets stay marked after a change
- [ ] kg works (switch units in settings first)
- [ ] gallery section added; build, test, lint pass; committed

## Out of scope
A plate calculator outside a workout (out of scope for the release).

## Contracts touched
Reads `src/lift`, `src/meta`, `flow`.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
