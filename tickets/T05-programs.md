# T05 — Program list and start weights
Status: todo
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
- [ ] `?save=fresh`: PROGRAM lists four built-ins and CUSTOM; picking 5/3/1 asks for four training maxes; START lands on home with PRESS DAY next
- [ ] `?save=all`: CURRENT on 5×5; CHANGE WEIGHTS shows the stored weights; SAVE keeps them
- [ ] Switching with `?save=lifting` asks first
- [ ] gallery section added; build, test, lint pass; committed

## Out of scope
The custom editor itself (already written; reviewed in T09).

## Contracts touched
Reads `src/lift`, `src/meta`, `flow`.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
