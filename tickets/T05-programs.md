# T05 — Program list and start weights
Status: done
Wave: 1 · Depends on: T00 · Blocks: T09

## Goal
Choosing what to run: the built-in programs and custom, then the starting weight for every track. This is how the user moves from 5×5 to Madcow or 5/3/1.

## Owns
`src/scenes/ProgramScene.ts`, `src/scenes/StartWeightsScene.ts` (replace both stubs), `src/scenes/programModel.ts` and its test, `tools/sections/programs.ts`.

## Read first
`docs/design.md` → "Program", "Built-in programs"; `src/lift/programs.ts`, `src/lift/engine.ts` (`startStates`), `src/lift/units.ts` (`incIn`, `roundWeight`), `src/meta/index.ts` (`programById`, `currentProgram`, `chooseProgram`, `trackStates`, `gear`, `getSave`), `src/scenes/CustomScene.ts` for how a scrolling list with `Scroller` was done.

## Requirements
1. Layouts, ids (`p:{id}` for cards, `custom`, `weights`, `m{k}`, `p{k}`, `r{k}`, `start`, `back`) and wording per the design.
2. Cards show the blurb's two lines (`blurb` has a `\n`).
3. Start weights: values per track, stepping 5 lb / 2.5 kg, floors per the design, adjustable rows, START or SAVE, and the SWITCH question with a workout in progress.
4. `programModel.ts`: the note lines by basis (a program's tracks share one basis; custom is `work`), the initial values, stepping.

## Tests
Initial values for a new program (from `startStates`, in kg too) and for the current one (from the save); stepping floors; the notes by basis.

## Acceptance criteria
- [x] `?save=fresh`: PROGRAM lists four built-ins and CUSTOM; picking 5/3/1 asks for four training maxes; START lands on home with PRESS DAY next (verified headlessly in `programModel.test.ts`: items, route, `progress.program` = `531`, `nextDay` 0; not seen in a browser)
- [x] `?save=all`: CURRENT on 5×5; CHANGE WEIGHTS shows the stored weights; SAVE keeps them (headless test; CURRENT drawing not seen)
- [x] Switching with `?save=lifting` asks first (headless test: SWITCH? question, nothing changes until SWITCH)
- [x] gallery section added (`tools/sections/programs.ts`, not opened in a browser); build, test, lint pass; committed

## Out of scope
The custom editor itself (already written; reviewed in T09).

## Contracts touched
Reads `src/lift`, `src/meta`, `flow`.

## Contract changes
None. `StartWeightsData` stays as it was in `StartWeightsScene.ts`; only the save API (`chooseProgram`, `setTrackWeight`, `saveWorkout`, `trackStates`, `programById`, `currentProgram`, `gear`, `getSave`) and `withTrackWeight` are used.

## Notes
- **Not checked visually.** No browser is installed in this environment, so neither screen nor the gallery section was looked at, at `?h=400` or `?h=520`. What was checked: a throwaway recording renderer (not committed) confirmed every text run on both screens lands inside the 240 px width and in the intended rows at 400 px; the five program cards and CHANGE WEIGHTS end at about y 342, so the list only scrolls on very small buffers or long custom routines. T09 should look at both screens on a real display.
- The acceptance flows are driven headlessly at the bottom of `programModel.test.ts` (flow mocked, memory saves from `debugSave`): fresh → 5/3/1 → START; all → CHANGE WEIGHTS → SAVE (weights, fails and `nextDay` unchanged); lifting → START on Madcow asks SWITCH? and only SWITCH drops the workout (history kept).
- **Deviation from the design: SAVE on the current program does not call `chooseProgram`.** `chooseProgram` resets `nextDay` to 0, every track's `fails`/`count`/`short` (so a 5/3/1 lifter would restart the wave) and drops the workout in progress. CHANGE WEIGHTS should only change weights, so SAVE calls `setTrackWeight` for each track whose value changed, and if a workout in progress belongs to this program, re-prescribes that track's sets with `withTrackWeight` (marks kept), the same as the weight overlay's FROM NOW ON. So SAVE never asks SWITCH?; START on another program still does whenever any workout is in progress. If the coordinator prefers the design as written, it's a two-line change in `StartWeightsScene.confirm`.
- Step size is `max(5 lb / 2.5 kg, a pair of the smallest plate)`, so a gym whose smallest plate is 5 lb steps 10 lb rather than offering weights the plates can't make. With the default plates it is exactly 5 lb / 2.5 kg. Values are not snapped to the plate grid otherwise; the engine rounds every prescribed set anyway.
- Floors: a barbell lift never goes under `settings.bar`, anything else never under 0. A bodyweight lift at 0 reads "BW"; every other value reads "135 LB" / "60 KG".
- Tapping a row (`r{k}`) only focuses it (left/right adjusts it); the − and + buttons do the stepping. The design didn't say what a tap on the row does, and a stray tap that changes a weight seemed worse than one that does nothing.
- On the program list, focus starts on the current program's card (else the first). Picking the current built-in's card opens start weights in SAVE mode, the same as CHANGE WEIGHTS.
- On start weights, START sits at the end of the scrolling list (as SAVE does in the custom editor), not pinned to the bottom.
- An unknown program id in `StartWeightsData` routes back to the program list.
