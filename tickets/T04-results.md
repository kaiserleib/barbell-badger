# T04 — Results screen
Status: done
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
- [x] Finishing a clean `?save=all` workout shows Brick flexing, the streak counting 30 → 31, and every lift "+5" (checked headlessly, not in a browser: see Notes)
- [x] A milestone (craft one in the gallery) shows NEW MILESTONE! and plays `cheer` (verdict and `cheer` flag unit-tested; the sound itself not heard)
- [x] Fits at `?h=400`; gallery section added (text extents checked headlessly at 400 and 520; not looked at)
- [x] build, test, lint pass; committed

## Out of scope
Sharing results; charts.

## Contracts touched
Reads `Finished` from `src/meta`. Plays `cheer`.

## Contract changes
None. Reads `Finished` from `src/meta`, `Brick` from `src/coach`, `countUp` from `src/ui`, and plays `cheer` through `playSfx` from `src/audio`.

## Notes
- **Not verified visually.** No browser is installed in this environment (and none was installed), so neither the app at `?save=all&mute` nor `tools/gallery.html` was opened. What was checked instead: `resultsModel.test.ts` (17 tests); and a throwaway Vitest run (not committed) that finished a clean workout on `debugSave('all')`, drove `ResultsScene` for 4 s and recorded every `text` call with a fake renderer at heights 400 and 520. It showed the streak ending at 31 (from 30), the lines "SQUAT +5 265 → 270 LB", "BENCH PRESS +5 170 → 175 LB", "BARBELL ROW +5 170 → 175 LB", "TIME 47:12", `cheer` played once, every text inside 16..224 px wide and nothing past the HOME button. A second throwaway run showed the deload line replacing the verdict after it typed. Sprites, colors, the blink and the bubble were not seen. T09 should look at the gallery's Results section and at `?save=all&mute&h=400` / `&h=520` after FINISH.
- **Streak placement.** The design gives Brick and the bubble but not where the streak goes; it sits under the bubble beside Brick ("STREAK" at y 94, the number at scale 3 centered on x 161, "NEW MILESTONE!" at y 134), so "NEXT TIME" can start at y 150 and up to 14 change lines fit at h 400 (a custom day has at most 8). More than fit collapse into "+{n} MORE". At 520 the time line and HOME stay anchored to the bottom, leaving space under the list.
- **"+5".** The acceptance asks for "+5" while the design asks for `from → to` and the unit, so each line shows both: the difference ("+5", "-20") in the line's color just left of "265 → 270 LB", drawn only when it fits beside the name. Bodyweight 0 reads "BW". Lift names are ITEM cyan (DIM for a skipped one).
- **Verdict details.** `comeback` means `before.streak === 0 && before.lost > 0`, so a first-ever workout is not a comeback. `cheer` plays on a milestone or when every set was made, whichever mood wins (a clean comeback cheers too); it plays when the count-up lands (0.3 s delay + 0.8 s). A milestone makes flex Brick's resting pose on this screen; `finishMade` flexes for 3 s; `finishPartial` rests smug. A workout with no sets at all counts as partial.
- **Deload line** is said 2 s after the verdict finishes typing (or the milestone/comeback line), naming the first lift whose deduplicated change is `down`.
- **Time** uses `clock` style below an hour ("TIME 47:12") and "TIME 1:05:09" from an hour on, rather than `clock`'s "65:09", since sessions can run 75 minutes.
- **Dedup, a possible follow-up.** Lines keep the order a track first appears and show its last change, as specified. In a custom routine with the same lift twice in a day, both slots share a track and the engine moves it twice, so the last change reads e.g. "140 → 145" when the day started at 135. Showing the first `from` with the last `to` would be truer; left as specified for the coordinator to decide.
- Esc and HOME both go to `flow.home()` (with `ui_back` / `ui_confirm`). There is no back arrow, per the design.
- `tickets/README.md`'s status table was left alone (outside this ticket's paths).
