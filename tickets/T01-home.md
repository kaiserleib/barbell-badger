# T01 — Home screen
Status: todo
Wave: 1 · Depends on: T00 · Blocks: T09

## Goal
The screen the app opens on: Brick and his line for the user's attendance, the streak, the next workout with its lifts and weights, and START. It is the first thing the user sees every session and where Brick's teasing and praise live.

## Owns
`src/scenes/HomeScene.ts` (replace the stub), `src/scenes/home.ts` and `src/scenes/home.test.ts` (pure model, optional), `tools/sections/home.ts`.

## Read first
`docs/design.md` → "Home", "What he says", "Attendance and the streak". `src/coach/` (Brick, `homeMood`), `src/meta/index.ts` (`currentProgram`, `trackStates`, `gear`, `openWorkout`, `saveWorkout`, `setNextDay`, `attendanceNow`, `getSave`), `src/lift/workout.ts` (`startWorkout`, `summarize`, `setsDone`), `src/scenes/common.ts`, `src/scenes/ConfirmOverlay.ts` and `SettingsOverlay.ts` for the scene style. Spotter School's title screen is not needed; everything is specified here.

## Requirements
1. Layout, items and labels exactly as `docs/design.md` → "Home" (item ids `brick`, `prevDay`, `nextDay`, `start`, `discard`, `history`, `programs`, `settings`).
2. Brick: a `Brick` instance updated in `tick(dt)`; on enter, `homeMood(attendanceNow())` sets `base` and says the mood with `{ n, day }` (`day` is the next workout's day name). Tapping Brick says another line of the same mood.
3. The preview of the next workout comes from `startWorkout(program, nextDay, trackStates(), gear(), Date.now())` without saving it; with a workout in progress, from that workout. Recompute when the day changes or on enter, not every frame.
4. START: `openWorkout()` then `flow.workout()`; with no program, `flow.programs()`. DISCARD asks through `flow.confirm` and then `saveWorkout(null)` and refreshes.
5. Weights read in the user's unit; 0 reads "BW" (`weightLabel`).
6. Esc does nothing on home.

## Tests
If the preview and labels are computed in `home.ts`, test them: a fresh save has no program; `debugSave('all')` previews WORKOUT A with three lifts and "5×5 …" summaries; `lifting` shows RESUME and a done/total count.

## Acceptance criteria
- [ ] `?save=fresh`: Brick says a `first` line; START reads PICK A PROGRAM and opens the program list
- [ ] `?save=all`: streak 30, workouts 30, the next workout's three lifts with weights; Brick flexes (streak ≥ 5)
- [ ] `?save=late` shows Brick smug with a `later` or `latest` line; `?save=asleep` shows him asleep with a dimmed bubble
- [ ] `?save=lifting`: RESUME, "{done}/{total} SETS", DISCARD asks and then clears the workout
- [ ] The day arrows cycle the program's days and persist the choice
- [ ] Layout fits at `?h=400` and `?h=520`; gallery section added
- [ ] build, test, lint pass; committed

## Out of scope
The workout screen (T02), program choice (T05), settings (T06).

## Contracts touched
Reads `src/coach`, `src/meta`, `src/lift`, `flow`, `common.ts`.

## Contract changes
*(Filled in by the implementer.)*

## Notes
*(Filled in by the implementer.)*
