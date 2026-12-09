# T02 — Workout screen
Status: done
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
- [x] `?save=lifting`: the workout opens with two sets made and the rest clock near 0:40, counting *(checked headlessly: the scene opens the crafted workout, focus lands on the third set, the clock reads from `restFrom`; not seen in a browser)*
- [x] Tapping a circle cycles exactly as `tapSet` and persists across a reload *(the tap goes through `tapSet`/`withDone` and `saveWorkout`, unit-tested and driven headlessly; an actual page reload was not tried)*
- [ ] A Madcow medium day and a custom day with 8 lifts scroll; the footer stays put *(logic checked headlessly: an 8-lift day has a scroll range, a drag scrolls it, presses under the header are refused, keyboard focus reveals; both days are in the gallery; not seen or dragged in a browser. A Madcow medium day is 219 px of content and fits the 294 px list at h=400, so it has nothing to scroll)*
- [x] Rest target reached plays `rest_done` once; Brick nudges once at +120 s *(`RestWatch` unit tests and a headless run of the scene; not heard)*
- [x] FINISH with empty sets asks first; finishing lands on results with the right `Finished` *(headless: the question text, then `completeWorkout` and `flow.results` with the marked sets)*
- [ ] Fits at `?h=400` and `?h=520`; gallery section added *(gallery section added, item geometry checked headlessly at both heights; never looked at: no browser here)*
- [x] build, test, lint pass; committed
## Out of scope
The weight overlay (T03), results (T04).

## Contracts touched
Reads `src/lift`, `src/meta`, `src/coach`, `flow`, `common.ts`. Plays the T00 presets `set_done`, `set_miss`, `rest_done`.

## Contract changes
None. Only the owned files changed.

## Notes
**Not verified (no browser in this environment):** nothing was looked at, heard or touched. Verification was unit tests (`workoutView.test.ts`, 24 tests), `build`/`test`/`lint`, and a throwaway headless run of `WorkoutScene` with a fake canvas (layout at 400 and 520, tapping by pointer, rest cue, weight button, FINISH and its question, scrolling an 8-lift day, keyboard reveal), deleted before the commit. T09 should look at the gallery section and at `?save=lifting&mute` at `?h=400` and `?h=520`.

Calls made while the user was away:
- **"@" isn't in either font** (it would draw as "?"), so the percent scheme reads `5×10 AT 50%`, not `5×10 @ 50%`.
- **Ramp with mixed reps:** "RAMP {n}×{reps}" can't describe Madcow's medium day, so ramps list runs of equal reps: `RAMP 5×5`, `RAMP 4×5, 1×3, 1×8`. The 5/3/1 deload week reads `WEEK 4: DELOAD`.
- **Brick's pacing (`Chatter`):** a line asked for within 1.5 s of the last waits; a newer request replaces the waiting one, and when it is said it replaces whatever is still typing. Lines show their first two rows. `amrap` beats `setMissed` beats `setMade` when one tap qualifies for several; `amrap` is said once per set per visit to the screen.
- **Rest cues on opening the screen:** if the clock is already past its target (or +120 s) when the screen opens, those cues are taken as already given, so resuming a workout doesn't ding. While the screen is open, both fire once per `restFrom`.
- **Taps:** a light haptic goes with `set_done`/`set_miss`; emptying a set plays nothing. A tap on a circle doesn't also play the menu's `ui_move` focus click. List items (circles, weight buttons) take presses only when the press lands inside the list area; header and footer items only outside it. Drags start only in the list. Hidden items stay in the menu, so keyboard focus can reach them and the list scrolls to reveal the whole block.
- **Keyboard focus starts on the first unmarked set** (the third squat set on `lifting`).
- **WorkoutScene calls `openWorkout()` itself on enter.** It returns the workout in progress or starts the next day's, so it works whether or not Home has opened it (the T00 Home stub doesn't). No program or no workout → home.
- **Re-reading the save:** every update and draw compares `progress.workout` by identity and re-lays out only when it changed, which covers the weight overlay changing weights under the frozen scene.
- **Circle drawing:** midpoint circles are odd-sized, so a circle of diameter `d` draws 2·floor((d−1)/2)+1 px wide (29 for 30). The empty ring is `VOID.haze` with a `VOID.void` centre, so the target reads over the backdrop. The focus ring sits 1 px outside the circle with a 1 px gap. The pop draws it 2 px larger for 0.1 s.
- **Rest clock bar:** 96 px wide under the clock; the clock is white counting, mint bands once reached.

For the coordinator:
- `tests/ids.test.ts` finds sfx uses with `\bsfx\('…'\)`, which doesn't match `playSfx('…')`, so `set_done`, `set_miss` and `rest_done` still count as "planned" rather than used after this ticket.
- The gallery section swaps the app-wide memory save in before each of its views draws (`useMemorySave`), because the save API is global. Other screen sections that craft saves need the same pattern, or they will draw from whichever save was set last.
