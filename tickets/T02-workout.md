# T02 — Workout screen
Status: todo
Wave: 1 · Depends on: T00 · Blocks: T09

## Goal
The heart of the app: one row of circles per lift, tap a circle when the set is done, the rest clock underneath, Brick reacting in the footer, and FINISH logging the workout. It must feel as quick as the StrongLifts screen the user is used to.

## Owns
`src/scenes/WorkoutScene.ts` (replace the stub), `src/scenes/workoutView.ts` and `src/scenes/workoutView.test.ts` (pure layout and state model), `tools/sections/workout.ts`.

## Read first
`docs/design.md` → "Workout", "Tapping and resting", "What he says" (workout rows); `docs/art-direction.md` → palette roles for circles, "Motion and juice". `src/lift/workout.ts` (`tapSet`, `withDone`, `setsDone`, `AMRAP_CAP`), `src/lift/engine.ts` (`restFor`, `setMade`, `waveWeek`), `src/meta/index.ts` (`openWorkout`, `saveWorkout`, `completeWorkout`, `attendanceNow`, `currentProgram`, `getSettings`), `src/lift/streak.ts` (`isMilestone`), `src/coach/brick.ts`, `src/scenes/common.ts` (`Scroller`, `clock`, `weightWithUnit`), `src/platform` (haptics: `platform.haptics.impact`, only when `getSettings().haptics`), `src/audio` (`playSfx`).

## Requirements
1. Layout, ids (`back`, `w{i}`, `s{i}_{j}`, `finish`) and sizes as `docs/design.md` → "Workout". The block layout (block tops, circle diameter and x positions, content height) is computed in `workoutView.ts` from the workout and the buffer height, so it can be tested.
2. Scrolling with `Scroller`: items are offset by the scroll, items under the header or footer can't be tapped, drawing is clipped to the list area (`ctx.save/clip`), and keyboard focus scrolls into view.
3. Taps per the design: `tapSet`, `withDone`, `saveWorkout`, sfx `set_done` / `set_miss`, light haptic, rest clock restart or stop, a 0.1 s "pop" on a newly made circle.
4. Brick at 1× with the 2-row bubble; moods `wake`/`start` on enter, `setMade`, `setMissed`, `amrap`, `restLong` per the table. Don't chatter: at most one new line per 1.5 s; a newer line replaces one that is still typing.
5. Rest clock from `workout.restFrom`/`restFor` (wall clock, survives reloads). `rest_done` and a medium haptic once when the target is reached, `restLong` once at +120 s. These "once" flags reset when the clock restarts.
6. The scheme line: `straight` "{sets}×{reps}" (with "+" for AMRAP), `range` "{sets}×{min}-{max}", `wave` "WEEK {w}: 5/5/5+" (or 3/3/3+, 5/3/1+, DELOAD), `ramp` "RAMP {n}×{reps}", `percent` "{sets}×{reps} @ {pct}%". Read the slot from `currentProgram().days[workout.day].slots[lift.slot]`.
7. FINISH and its two questions per the design; then `completeWorkout(isMilestone)` and `flow.results(finished)`.
8. The weight button opens `flow.weight({ lift: i })`; after the overlay closes the screen redraws from the saved workout (re-read it each frame or on resume, cheaply).
9. If there is no program or no workout, go home.

## Tests
`workoutView.test.ts`: circle diameter for 1, 3, 5, 6 and 10 sets; block heights and total content height for the 5×5 day, a Madcow medium day (6 sets of differing weights) and a 5/3/1 BBB day; the scheme strings above; which items are tappable at a given scroll.

## Acceptance criteria
- [ ] `?save=lifting`: the workout opens with two sets made and the rest clock near 0:40, counting
- [ ] Tapping a circle cycles exactly as `tapSet` and persists across a reload
- [ ] A Madcow medium day and a custom day with 8 lifts scroll; the footer stays put
- [ ] Rest target reached plays `rest_done` once; Brick nudges once at +120 s
- [ ] FINISH with empty sets asks first; finishing lands on results with the right `Finished`
- [ ] Fits at `?h=400` and `?h=520`; gallery section added
- [ ] build, test, lint pass; committed

## Out of scope
The weight overlay (T03), results (T04).

## Contracts touched
Reads `src/lift`, `src/meta`, `src/coach`, `flow`, `common.ts`. Plays the T00 presets `set_done`, `set_miss`, `rest_done`.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
