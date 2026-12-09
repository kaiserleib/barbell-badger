# T04 — Results screen
Status: todo
Wave: 1 · Depends on: T00 · Blocks: T09

## Goal
After FINISH: Brick's verdict, the streak counting up (with a fuss at milestones), what changes next time, and HOME. The payoff for showing up.

## Owns
`src/scenes/ResultsScene.ts` (replace the stub), `src/scenes/resultsModel.ts` and `src/scenes/resultsModel.test.ts`, `tools/sections/results.ts`.

## Read first
`docs/design.md` → "Results", "What he says" (results rows); `src/meta/index.ts` (`Finished`), `src/lift/workout.ts` (`LogEntry`), `src/lift/library.ts` (`liftName`), `src/ui/results.ts` (`countUp`), `src/coach`.

## Requirements
1. Data `Finished { entry, before, after, milestone, started }`; layout and ids (`home`) per the design.
2. `resultsModel.ts` (pure): the verdict mood (`milestone` > `comeback` > `finishMissed` > `finishPartial` > `finishMade`), its pose, whether `cheer` plays, the change lines (deduplicated by track, last wins) with their colors, and the time string.
3. The `deload` line 2 s after the verdict has finished typing, when any change is `down`, naming the first such lift.
4. HOME and Esc → `flow.home()`.
5. The gallery section draws three cases: a clean workout, a milestone, and a deload.

## Tests
`resultsModel.test.ts`: each verdict case; dedup of a track listed twice (5×5 squat on both days is one track, but Madcow's light day lists squat with no change); time formatting.

## Acceptance criteria
- [ ] Finishing a clean `?save=all` workout shows Brick flexing, the streak counting 30 → 31, and every lift "+5"
- [ ] A milestone (craft one in the gallery) shows NEW MILESTONE! and plays `cheer`
- [ ] Fits at `?h=400`; gallery section added
- [ ] build, test, lint pass; committed

## Out of scope
Sharing results; charts.

## Contracts touched
Reads `Finished` from `src/meta`. Plays `cheer`.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
