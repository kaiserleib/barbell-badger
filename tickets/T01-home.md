# T01 — Home screen
Status: done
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
- [x] `?save=fresh`: Brick says a `first` line; START reads PICK A PROGRAM and opens the program list (unit-tested; not looked at in a browser)
- [x] `?save=all`: streak 30, workouts 30, the next workout's three lifts with weights; Brick flexes (streak ≥ 5) (unit-tested model; not looked at)
- [x] `?save=late` shows Brick smug with a `later` or `latest` line; `?save=asleep` shows him asleep with a dimmed bubble (mood and pose unit-tested; the dimmed bubble is `Brick.drawBubble`'s own sleep styling, not looked at)
- [x] `?save=lifting`: RESUME, "{done}/{total} SETS", DISCARD asks and then clears the workout (unit-tested through the scene's items with `flow` mocked)
- [x] The day arrows cycle the program's days and persist the choice (unit-tested)
- [ ] Layout fits at `?h=400` and `?h=520`; gallery section added. Gallery section `tools/sections/home.ts` added. Item rects are tested to stay on screen and not overlap at 400 and 520 for fresh, all and lifting; the drawn text (streak band, panel lines, bubble) was checked only by arithmetic, never rendered: no browser here.
- [x] build, test, lint pass; committed

## Out of scope
The workout screen (T02), program choice (T05), settings (T06).

## Contracts touched
Reads `src/coach`, `src/meta`, `src/lift`, `flow`, `common.ts`.

## Contract changes
None. Only `src/scenes/HomeScene.ts`, `src/scenes/home.ts`, `src/scenes/home.test.ts` and `tools/sections/home.ts` changed (plus this file).

## Notes
- **Not verified visually.** No browser was available in this environment (and none may be installed), so neither the dev server on port 5101 nor the gallery was opened, and e2e was not run. Everything here was checked with `npm run build`, `npm run test`, `npm run lint` and unit tests. T09 (or anyone with a browser) should look at `/tools/gallery.html` → Home and at `/?mute&save=fresh|all|late|asleep|lifting&h=400|520` before trusting the pixels.
- **Model.** `src/scenes/home.ts` turns the save into a `HomeModel` (lines, labels, streak, mood). The scene reads it on enter and again on the next tick after any save change (`onSaveChange` sets a dirty flag), which covers the day arrows, DISCARD and a unit switch in the settings overlay, without recomputing every frame. The subscription is dropped on `exit`.
- **Tests.** `home.test.ts` covers the model on every crafted save, `liftSummary` (BW for 0), the "+{n} MORE" collapse, and drives `HomeScene` itself through its items with `flow` mocked: START/PICK A PROGRAM routing, arrows persisting `nextDay`, RESUME keeping the same workout, DISCARD going through `flow.confirm` and clearing on yes, Esc doing nothing, and item rects fitting at h 400 and 520. Layout is called directly in tests because `render` needs a DOM canvas.
- **Calls I made (the user was away):**
  - The day arrows are also hidden for a one-day program (they would do nothing). The design only says to hide them during a workout in progress.
  - WORKOUTS shows `stats.workouts` (workouts ever), not the history length, so deleting a history entry doesn't lower it. Both are 30 on `?save=all`.
  - A `progress.workout` left from a different program is not treated as in progress (same test `openWorkout` uses), so home shows START and the new program's day, and `openWorkout` then starts a fresh workout.
  - Changing the day with the arrows doesn't make Brick say a new line; a `greet` or `streak` line that names `{day}` keeps the old day name until he is tapped or home is re-entered. Saying a line on every arrow felt too chatty.
  - Tapping Brick plays `ui_move` (a soft click); keyboard focus on him is shown as pink corner brackets rather than the select bar, which would sit behind his sprite.
  - With a workout in progress, the day name sits at panel y+8 and "{done}/{total} SETS" (dim, ui font) at y+19; lift lines start at y+31 in both cases. "NO PROGRAM YET" takes the title row and "PICK ONE TO START." one lift line, so that panel is 48 px tall.
  - The streak and workouts columns are centred at x 60 and x 180; streak number at y 137 (scale 3), workouts at y 141 (scale 2), "LAST STREAK {lost}" at y 164.
- **For other tickets.** `summarize` prints a weight of 0 as "0"; home swaps that for "BW" locally (`liftSummary` in `home.ts`). T02/T04 may want the same.
- The gallery's existing Menus section (`tools/sections/menus.ts`, not mine) still constructs a `HomeScene` without calling `enter`; the scene reads the save lazily in that case, so it draws the panel from whatever the gallery's save is (the default one: no program) and Brick says nothing there, since his line is said on enter.
- `tickets/README.md`'s status table was left for the coordinator to update at merge.
